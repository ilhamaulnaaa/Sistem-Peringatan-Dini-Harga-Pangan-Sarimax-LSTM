import os
import pickle
from typing import Any, Optional, cast
import numpy as np
import pandas as pd
from statsmodels.tsa.statespace.sarimax import SARIMAX, SARIMAXResults
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
    mean_absolute_percentage_error
)
import tensorflow as tf
from keras.models import Sequential, load_model
from keras.layers import Input, LSTM, Dense
from keras.callbacks import EarlyStopping


class SarimaxLSTMModel:
    """
    Arsitektur Model Prediksi Deret Waktu Hibrid SARIMAX-LSTM (y_hat = L_hat + N_hat)
    untuk Sistem Peringatan Dini Harga Cabai Kota Cilegon.

    - Tahap 1 (SARIMAX): Menangkap komponen linear, tren, siklus musiman mingguan (s=7),
      serta pengaruh variabel eksogen cuaca dan kalender hari besar.
    - Tahap 2 (LSTM): Mempelajari pola non-linear pada residual (selisih error) SARIMAX.
    """

    def __init__(
        self,
        sarimax_order: tuple[int, int, int] = (1, 1, 1),
        seasonal_order: tuple[int, int, int, int] = (1, 0, 1, 7),
        look_back: int = 14,
        lstm_units: int = 64,
        dense_units: int = 32,
        dropout_rate: float = 0.2,
        random_seed: int = 42
    ) -> None:
        self.sarimax_order = sarimax_order
        self.seasonal_order = seasonal_order
        self.look_back = look_back
        self.lstm_units = lstm_units
        self.dense_units = dense_units
        self.dropout_rate = dropout_rate
        self.random_seed = random_seed

        self.scaler_exo = MinMaxScaler(feature_range=(-1, 1))
        self.scaler_res = MinMaxScaler(feature_range=(-1, 1))
        self.sarimax_fit: Optional[Any] = None
        self.lstm_model: Optional[Sequential] = None
        self.train_resid_scaled_: Optional[np.ndarray] = None
        self.feature_cols_: Optional[list[str]] = None

        np.random.seed(self.random_seed)
        tf.random.set_seed(self.random_seed)

    @staticmethod
    def _create_sequences(data: np.ndarray, look_back: int) -> tuple[np.ndarray, np.ndarray]:
        X, y = [], []
        for i in range(look_back, len(data)):
            X.append(data[i - look_back:i])
            y.append(data[i])
        return np.array(X, dtype=np.float32), np.array(y, dtype=np.float32)

    def _build_lstm(self) -> Sequential:
        model = Sequential([
            Input(shape=(self.look_back, 1)),
            LSTM(
                self.lstm_units,
                activation="tanh",
                dropout=self.dropout_rate
            ),
            Dense(self.dense_units, activation="tanh"),
            Dense(1, activation="linear")
        ])
        model.compile(optimizer="adam", loss="mse")
        return model

    def fit(
        self,
        train_y: pd.Series,
        train_exog: pd.DataFrame,
        epochs: int = 80,
        batch_size: int = 32,
        validation_split: float = 0.15,
        verbose: Any = 0
    ):
        """
        Melatih model SARIMAX terlebih dahulu, lalu melatih LSTM pada residualnya.
        """
        self.feature_cols_ = list(train_exog.columns)

        # 1. Normalisasi eksogen HANYA pada data latih (mencegah data leakage)
        train_exog_scaled = pd.DataFrame(
            self.scaler_exo.fit_transform(train_exog[self.feature_cols_]),
            index=train_exog.index,
            columns=self.feature_cols_
        )

        # 2. Latih model linear & musiman mingguan (SARIMAX)
        sarimax_spec = SARIMAX(
            train_y,
            exog=train_exog_scaled,
            order=self.sarimax_order,
            seasonal_order=self.seasonal_order,
            enforce_stationarity=False,
            enforce_invertibility=False
        )
        sarimax_fit = cast(Any, sarimax_spec.fit(disp=False))
        self.sarimax_fit = sarimax_fit

        # 3. Hitung residual in-sample (lewati indeks awal akibat differencing orde d)
        d_order = self.sarimax_order[1]
        train_pred_linear = pd.Series(sarimax_fit.fittedvalues, index=train_y.index)
        train_resid = (train_y.iloc[d_order:] - train_pred_linear.iloc[d_order:]).to_numpy().reshape(-1, 1)

        # 4. Normalisasi residual dan bentuk sliding window untuk input LSTM
        train_resid_scaled = np.asarray(self.scaler_res.fit_transform(train_resid), dtype=np.float32)
        self.train_resid_scaled_ = train_resid_scaled
        X_train, y_train = self._create_sequences(train_resid_scaled, self.look_back)

        # 5. Bangun dan latih jaringan LSTM
        lstm_model = self._build_lstm()
        self.lstm_model = lstm_model
        early_stop = EarlyStopping(
            monitor="val_loss",
            patience=10,
            restore_best_weights=True
        )
        history = lstm_model.fit(
            X_train,
            y_train,
            validation_split=validation_split,
            epochs=epochs,
            batch_size=batch_size,
            callbacks=[early_stop],
            verbose=cast(Any, verbose)
        )
        return history

    def evaluate_rolling(self, test_y: pd.Series, test_exog: pd.DataFrame):
        """
        Evaluasi prediksi harian one-step-ahead (rolling) pada data uji.
        Mengembalikan DataFrame hasil prediksi, metrik evaluasi, dan state SARIMAX terbaru.
        """
        if (
            self.sarimax_fit is None
            or self.lstm_model is None
            or self.train_resid_scaled_ is None
            or self.feature_cols_ is None
        ):
            raise RuntimeError("Model belum dilatih atau dimuat. Jalankan fit() atau load() terlebih dahulu.")

        test_exog_scaled = pd.DataFrame(
            self.scaler_exo.transform(test_exog[self.feature_cols_]),
            index=test_exog.index,
            columns=self.feature_cols_
        )

        # Terapkan filter rolling SARIMAX pada data uji
        sarimax_test_res = cast(Any, self.sarimax_fit.apply(test_y, exog=test_exog_scaled))
        sarimax_test_pred = pd.Series(sarimax_test_res.fittedvalues, index=test_y.index)

        d_order = self.sarimax_order[1]
        y_true_eval = test_y.iloc[d_order:].to_numpy()
        sarimax_eval = sarimax_test_pred.iloc[d_order:].to_numpy()
        eval_dates = test_y.index[d_order:]

        # Hitung residual uji & sambungkan dengan ekor residual latih untuk jendela look_back
        test_resid = (y_true_eval - sarimax_eval).reshape(-1, 1)
        test_resid_scaled = np.asarray(self.scaler_res.transform(test_resid), dtype=np.float32)
        combined_resid_scaled = np.vstack([self.train_resid_scaled_, test_resid_scaled])

        X_all, _ = self._create_sequences(combined_resid_scaled, self.look_back)
        train_seq_len = len(self.train_resid_scaled_) - self.look_back
        X_test_lstm = X_all[train_seq_len:]

        pred_resid_scaled = self.lstm_model.predict(X_test_lstm, batch_size=64, verbose=cast(Any, 0))
        pred_resid = self.scaler_res.inverse_transform(pred_resid_scaled).flatten()

        # Gabungkan prediksi linear SARIMAX + koreksi residual non-linear LSTM
        hybrid_eval = sarimax_eval + pred_resid

        results_df = pd.DataFrame({
            "Tanggal": eval_dates,
            "Harga_Aktual": y_true_eval,
            "Prediksi_SARIMAX": sarimax_eval,
            "Koreksi_Residual_LSTM": pred_resid,
            "Prediksi_Hybrid": hybrid_eval
        })

        metrics = {
            "SARIMAX": self._compute_metrics(y_true_eval, sarimax_eval),
            "Hybrid_SARIMAX_LSTM": self._compute_metrics(y_true_eval, hybrid_eval)
        }
        return results_df, metrics, sarimax_test_res, combined_resid_scaled

    def predict_next_day(
        self,
        sarimax_state_res: Any,
        recent_resid_scaled: np.ndarray,
        next_exog_df: pd.DataFrame
    ) -> float:
        """
        Memprediksi harga untuk 1 hari berikutnya (t+1).
        """
        if self.lstm_model is None or self.feature_cols_ is None:
            raise RuntimeError("Model belum dilatih atau dimuat. Jalankan fit() atau load() terlebih dahulu.")

        next_exog_scaled = pd.DataFrame(
            self.scaler_exo.transform(next_exog_df[self.feature_cols_]),
            index=next_exog_df.index,
            columns=self.feature_cols_
        )
        next_linear = float(sarimax_state_res.forecast(steps=1, exog=next_exog_scaled).iloc[0])

        last_window = recent_resid_scaled[-self.look_back:].reshape(1, self.look_back, 1).astype(np.float32)
        next_resid_scaled = self.lstm_model(last_window, training=False).numpy()
        next_resid = float(self.scaler_res.inverse_transform(next_resid_scaled)[0, 0])

        return next_linear + next_resid

    def predict_multi_horizon(
        self,
        sarimax_state_res: Any,
        recent_resid_scaled: np.ndarray,
        future_exog_df: pd.DataFrame
    ) -> pd.DataFrame:
        """
        Memprediksi harga untuk N hari ke depan (misalnya 30 hari: t+1 s.d. t+30)
        secara bersamaan menggunakan SARIMAX forecast(steps=N) + koreksi residual LSTM rekursif.
        """
        if self.lstm_model is None or self.feature_cols_ is None:
            raise RuntimeError("Model belum dilatih atau dimuat. Jalankan fit() atau load() terlebih dahulu.")

        steps = len(future_exog_df)
        future_exog_scaled = pd.DataFrame(
            self.scaler_exo.transform(future_exog_df[self.feature_cols_]),
            index=future_exog_df.index,
            columns=self.feature_cols_
        )

        # 1. Prediksi komponen linear SARIMAX untuk N hari ke depan sekaligus
        linear_forecasts = np.asarray(
            sarimax_state_res.forecast(steps=steps, exog=future_exog_scaled),
            dtype=np.float64
        )

        # 2. Prediksi koreksi residual non-linear LSTM secara rekursif per hari
        window = recent_resid_scaled[-self.look_back:].reshape(1, self.look_back, 1).astype(np.float32).copy()
        resid_preds: list[float] = []

        for _ in range(steps):
            next_res_scaled = self.lstm_model(window, training=False).numpy()
            next_res = float(self.scaler_res.inverse_transform(next_res_scaled)[0, 0])
            resid_preds.append(next_res)

            # Geser jendela look_back 14 hari: buang hari terlama, masukkan prediksi residual terbaru
            window = np.concatenate([window[:, 1:, :], next_res_scaled.reshape(1, 1, 1)], axis=1)

        hybrid_forecasts = linear_forecasts + np.array(resid_preds, dtype=np.float64)
        return pd.DataFrame({
            "Tanggal": future_exog_df.index,
            "Horizon_Hari": np.arange(1, steps + 1),
            "Prediksi_SARIMAX": linear_forecasts,
            "Koreksi_Residual_LSTM": resid_preds,
            "Prediksi_Hybrid": hybrid_forecasts
        }).set_index("Tanggal")

    @staticmethod
    def _compute_metrics(y_actual: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
        return {
            "MAE": float(mean_absolute_error(y_actual, y_pred)),
            "RMSE": float(np.sqrt(mean_squared_error(y_actual, y_pred))),
            "MAPE": float(mean_absolute_percentage_error(y_actual, y_pred) * 100),
            "R2": float(r2_score(y_actual, y_pred))
        }

    def save(self, save_dir: str = "saved_models") -> None:
        """Menyimpan model LSTM (.keras), model SARIMAX (.pkl), dan scaler."""
        if self.sarimax_fit is None or self.lstm_model is None:
            raise RuntimeError("Tidak ada model terlatih untuk disimpan. Jalankan fit() terlebih dahulu.")

        os.makedirs(save_dir, exist_ok=True)
        self.lstm_model.save(os.path.join(save_dir, "lstm_residual.keras"))
        self.sarimax_fit.save(os.path.join(save_dir, "sarimax_fit.pkl"))

        meta = {
            "sarimax_order": self.sarimax_order,
            "seasonal_order": self.seasonal_order,
            "look_back": self.look_back,
            "lstm_units": self.lstm_units,
            "dense_units": self.dense_units,
            "dropout_rate": self.dropout_rate,
            "random_seed": self.random_seed,
            "scaler_exo": self.scaler_exo,
            "scaler_res": self.scaler_res,
            "train_resid_scaled_": self.train_resid_scaled_,
            "feature_cols_": self.feature_cols_
        }
        with open(os.path.join(save_dir, "model_artifacts.pkl"), "wb") as f:
            pickle.dump(meta, f)

    @classmethod
    def load(cls, save_dir: str = "saved_models") -> "SarimaxLSTMModel":
        """Memuat kembali model Hybrid SARIMAX-LSTM yang sudah tersimpan."""
        with open(os.path.join(save_dir, "model_artifacts.pkl"), "rb") as f:
            meta = pickle.load(f)

        obj = cls(
            sarimax_order=meta["sarimax_order"],
            seasonal_order=meta["seasonal_order"],
            look_back=meta["look_back"],
            lstm_units=meta["lstm_units"],
            dense_units=meta["dense_units"],
            dropout_rate=meta["dropout_rate"],
            random_seed=meta["random_seed"]
        )
        obj.scaler_exo = meta["scaler_exo"]
        obj.scaler_res = meta["scaler_res"]
        obj.train_resid_scaled_ = meta["train_resid_scaled_"]
        obj.feature_cols_ = meta["feature_cols_"]
        obj.sarimax_fit = SARIMAXResults.load(os.path.join(save_dir, "sarimax_fit.pkl"))
        obj.lstm_model = cast(Sequential, load_model(os.path.join(save_dir, "lstm_residual.keras")))
        return obj