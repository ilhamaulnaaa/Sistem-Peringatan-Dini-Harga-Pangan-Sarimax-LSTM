import os
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

import warnings
warnings.filterwarnings("ignore")

import pandas as pd
import matplotlib.pyplot as plt
from sarimax_lstm_model import SarimaxLSTMModel

# ==============================================================================
# 1. KONFIGURASI DIREKTORI, DATASET & AMBANG SISTEM PERINGATAN DINI
# ==============================================================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

FILE_HARGA_CANDIDATES = [
    os.path.join(DATA_DIR, "harga_cabai_cilegon_cleaned_2.csv"),
    os.path.join(DATA_DIR, "harga_cabai_cilegon_cleaned.csv"),
    os.path.join(BASE_DIR, "harga_cabai_cilegon_cleaned_2.csv"),
    os.path.join(BASE_DIR, "harga_cabai_cilegon_cleaned.csv"),
]
FILE_CUACA = os.path.join(DATA_DIR, "data_cuaca_cilegon_2022_2026.csv")

KOMODITAS_CONFIG = {
    "Cabai Rawit Merah": {
        "ambang_waspada": 70000,
        "ambang_operasi_pasar": 75000,
        "folder_model": os.path.join(BASE_DIR, "saved_models", "cabai_rawit_merah")
    },
    "Cabai Merah Besar": {
        "ambang_waspada": 55000,
        "ambang_operasi_pasar": 60000,
        "folder_model": os.path.join(BASE_DIR, "saved_models", "cabai_merah_besar")
    }
}

HORIZON_DAYS = 1     # Prediksi dasar t+1 (1 hari ke depan)
LOOK_BACK = 14       # Jendela historis 14 hari terakhir untuk LSTM
TRAIN_RATIO = 0.8    # 80% data latih, 20% data uji kronologis

# Puncak hari besar keagamaan (Idulfitri & Iduladha 2022-2026)
HARI_BESAR_PEAKS = pd.to_datetime([
    "2022-05-02", "2022-07-09",
    "2023-04-22", "2023-06-29",
    "2024-04-10", "2024-06-17",
    "2025-03-31", "2025-06-07",
    "2026-03-20", "2026-05-27"
])


def cari_file_harga() -> str:
    for path in FILE_HARGA_CANDIDATES:
        if os.path.exists(path):
            return path
    raise FileNotFoundError(f"File harga tidak ditemukan. Cek salah satu dari: {FILE_HARGA_CANDIDATES}")


def cari_file_cuaca() -> str:
    if os.path.exists(FILE_CUACA):
        return FILE_CUACA
    alt_cuaca = os.path.join(BASE_DIR, "data_cuaca_cilegon_2022_2026.csv")
    if os.path.exists(alt_cuaca):
        return alt_cuaca
    raise FileNotFoundError(f"File cuaca tidak ditemukan di: {FILE_CUACA}")


def tandai_hari_besar(tanggal_index: pd.DatetimeIndex) -> pd.Series:
    """Menandai periode H-14 hingga H+3 hari besar keagamaan."""
    flags = pd.Series(0, index=tanggal_index)
    for peak in HARI_BESAR_PEAKS:
        mask = (tanggal_index >= peak - pd.Timedelta(days=14)) & (tanggal_index <= peak + pd.Timedelta(days=3))
        flags.loc[mask] = 1
    return flags


def siapkan_dataset(file_harga: str, file_cuaca: str, horizon_days: int = 1):
    if not os.path.exists(file_cuaca):
        file_cuaca = cari_file_cuaca()

    df_harga = pd.read_csv(file_harga)
    df_cuaca = pd.read_csv(file_cuaca)

    df_harga["Date"] = pd.to_datetime(df_harga["tanggal"])
    df_cuaca["Date"] = pd.to_datetime(df_cuaca["Date"])

    df = pd.merge(
        df_harga.drop(columns=["tanggal"]),
        df_cuaca,
        on="Date",
        how="inner"
    ).set_index("Date").sort_index().asfreq("D")

    dt_index = pd.DatetimeIndex(df.index)
    df["is_hari_besar"] = tandai_hari_besar(dt_index)

    weather_cols = [
        "temperature_2m_mean",
        "precipitation_sum",
        "relative_humidity_2m_mean",
        "wind_speed_10m_max"
    ]
    calendar_cols = ["hari_ke", "bulan", "is_akhir_pekan", "is_hari_besar"]

    # Geser fitur cuaca sebesar horizon_days agar tidak bocor data masa depan
    df_feat = df[["Cabai Rawit Merah", "Cabai Merah Besar"] + calendar_cols].copy()
    for col in weather_cols:
        df_feat[f"{col}_lag{horizon_days}"] = df[col].shift(horizon_days)

    df_feat = df_feat.dropna()
    exo_cols = calendar_cols + [f"{c}_lag{horizon_days}" for c in weather_cols]
    return df, df_feat, exo_cols


def status_peringatan_dini(prediksi_harga: float, ambang_waspada: float, ambang_op: float) -> str:
    if prediksi_harga >= ambang_op:
        return "MERAH (SIAGA - Rekomendasi Operasi Pasar / Intervensi Pasokan)"
    if prediksi_harga >= ambang_waspada:
        return "KUNING (WASPADA - Pemantauan Ketat Stok Pedagang)"
    return "HIJAU (NORMAL - Harga Terkendali)"


def main() -> None:
    file_harga = cari_file_harga()
    file_cuaca = cari_file_cuaca()
    df_raw, df_feat, exo_cols = siapkan_dataset(file_harga, file_cuaca, HORIZON_DAYS)

    # Split kronologis tanpa shuffle
    split_idx = int(len(df_feat) * TRAIN_RATIO)
    train_df = df_feat.iloc[:split_idx]
    test_df = df_feat.iloc[split_idx:]

    output_dir = os.path.join(BASE_DIR, "outputs")
    os.makedirs(output_dir, exist_ok=True)

    last_raw_date = pd.DatetimeIndex(df_raw.index)[-1]

    for komoditas, cfg in KOMODITAS_CONFIG.items():
        print("=" * 74)
        print(f"MELATIH MODEL HYBRID SARIMAX-LSTM : {komoditas.upper()}")
        print("=" * 74)

        model = SarimaxLSTMModel(
            sarimax_order=(1, 1, 1),
            seasonal_order=(1, 0, 1, 7),
            look_back=LOOK_BACK,
            lstm_units=64,
            dense_units=32,
            dropout_rate=0.2,
            random_seed=42
        )

        # 1. Latih Model
        model.fit(
            train_y=train_df[komoditas],
            train_exog=train_df[exo_cols],
            epochs=80,
            batch_size=32,
            validation_split=0.15,
            verbose=0
        )

        # 2. Evaluasi Rolling pada Data Uji
        results_df, metrics, sarimax_test_res, combined_resid_scaled = model.evaluate_rolling(
            test_y=test_df[komoditas],
            test_exog=test_df[exo_cols]
        )

        for nama_model, m in metrics.items():
            print(
                f"{nama_model:20s} | MAE: Rp{m['MAE']:,.0f} | "
                f"RMSE: Rp{m['RMSE']:,.0f} | MAPE: {m['MAPE']:.2f}% | R2: {m['R2']:.4f}"
            )

        # 3. Simpan Model & Hasil Prediksi CSV
        model.save(cfg["folder_model"])
        slug = komoditas.lower().replace(" ", "_")
        csv_out = os.path.join(output_dir, f"hasil_prediksi_{slug}.csv")
        results_df.to_csv(csv_out, index=False)

        # 4. Prediksi Hari Berikutnya (t+1) untuk Peringatan Dini
        next_date = last_raw_date + pd.Timedelta(days=1)
        next_exo = pd.DataFrame([{
            "hari_ke": next_date.dayofweek,
            "bulan": next_date.month,
            "is_akhir_pekan": 1 if next_date.dayofweek >= 5 else 0,
            "is_hari_besar": int(tandai_hari_besar(pd.DatetimeIndex([next_date])).iloc[0]),
            f"temperature_2m_mean_lag{HORIZON_DAYS}": df_raw["temperature_2m_mean"].iloc[-1],
            f"precipitation_sum_lag{HORIZON_DAYS}": df_raw["precipitation_sum"].iloc[-1],
            f"relative_humidity_2m_mean_lag{HORIZON_DAYS}": df_raw["relative_humidity_2m_mean"].iloc[-1],
            f"wind_speed_10m_max_lag{HORIZON_DAYS}": df_raw["wind_speed_10m_max"].iloc[-1]
        }], index=[next_date])

        pred_besok = model.predict_next_day(sarimax_test_res, combined_resid_scaled, next_exo)
        status = status_peringatan_dini(pred_besok, cfg["ambang_waspada"], cfg["ambang_operasi_pasar"])

        print(f"Prediksi Besok ({next_date.date()}): Rp{pred_besok:,.0f}/kg -> {status}")
        print(f"Artefak model: {cfg['folder_model']}/ | CSV dasbor: {csv_out}\n")

        # 5. Simpan Grafik Evaluasi
        plt.figure(figsize=(12, 5))
        plt.plot(results_df["Tanggal"], results_df["Harga_Aktual"], label="Harga Aktual (Rp/kg)", color="#1f77b4", linewidth=1.5)
        plt.plot(results_df["Tanggal"], results_df["Prediksi_SARIMAX"], label="SARIMAX Tunggal", linestyle="--", color="#ff7f0e", alpha=0.8)
        plt.plot(results_df["Tanggal"], results_df["Prediksi_Hybrid"], label="Hybrid SARIMAX-LSTM", color="#2ca02c", linewidth=1.5)
        plt.axhline(cfg["ambang_operasi_pasar"], color="red", linestyle=":", label=f"Ambang Operasi Pasar (Rp{cfg['ambang_operasi_pasar']:,})")
        plt.title(f"Prediksi Harian {komoditas} Kota Cilegon (Hybrid SARIMAX-LSTM)")
        plt.xlabel("Tanggal")
        plt.ylabel("Harga (Rp/kg)")
        plt.legend()
        plt.grid(True, alpha=0.3)
        plt.tight_layout()
        plt.savefig(os.path.join(output_dir, f"grafik_{slug}.png"), dpi=150)
        plt.close()


if __name__ == "__main__":
    main()