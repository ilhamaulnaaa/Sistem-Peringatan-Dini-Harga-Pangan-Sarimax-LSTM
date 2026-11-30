import os
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

import warnings
warnings.filterwarnings("ignore")

import pandas as pd
from sarimax_lstm_model import SarimaxLSTMModel
from update_realtime_data import (
    update_cuaca_openmeteo,
    update_harga_cabai,
    ambil_prakiraan_cuaca_cilegon
)
from train_sarimax_lstm import (
    BASE_DIR,
    cari_file_harga,
    cari_file_cuaca,
    siapkan_dataset,
    tandai_hari_besar,
    status_peringatan_dini,
    KOMODITAS_CONFIG,
    HORIZON_DAYS,
    TRAIN_RATIO
)


def buat_fitur_masa_depan(df_raw: pd.DataFrame, n_days: int = 30) -> pd.DataFrame:
    """Menyusun fitur kalender pasti & prakiraan cuaca untuk t+1 sampai t+n_days."""
    tanggal_terakhir = pd.DatetimeIndex(df_raw.index)[-1]
    future_dates = pd.date_range(start=tanggal_terakhir + pd.Timedelta(days=1), periods=n_days, freq="D")

    # Fallback rata-rata 7 hari terakhir untuk horizon > 16 hari
    cuaca_recent = df_raw[[
        "temperature_2m_mean",
        "precipitation_sum",
        "relative_humidity_2m_mean",
        "wind_speed_10m_max"
    ]].tail(7).mean()

    future_exo = pd.DataFrame({
        "hari_ke": future_dates.day_of_week,
        "bulan": future_dates.month,
        "is_akhir_pekan": (future_dates.day_of_week >= 5).astype(int),
        "is_hari_besar": tandai_hari_besar(future_dates).to_numpy(),
        f"temperature_2m_mean_lag{HORIZON_DAYS}": cuaca_recent["temperature_2m_mean"],
        f"precipitation_sum_lag{HORIZON_DAYS}": cuaca_recent["precipitation_sum"],
        f"relative_humidity_2m_mean_lag{HORIZON_DAYS}": cuaca_recent["relative_humidity_2m_mean"],
        f"wind_speed_10m_max_lag{HORIZON_DAYS}": cuaca_recent["wind_speed_10m_max"],
    }, index=future_dates)

    # Suntikkan prakiraan cuaca nyata Open-Meteo (t+1 s.d. t+16)
    try:
        df_fc = ambil_prakiraan_cuaca_cilegon(n_days=16)
        cuaca_all = pd.concat([df_raw[df_fc.columns], df_fc])
        cuaca_all = cuaca_all[~cuaca_all.index.duplicated(keep="last")].sort_index()

        for dt in future_dates:
            lag_dt = dt - pd.Timedelta(days=HORIZON_DAYS)
            if lag_dt in cuaca_all.index:
                future_exo.loc[dt, f"temperature_2m_mean_lag{HORIZON_DAYS}"] = cuaca_all.loc[lag_dt, "temperature_2m_mean"]
                future_exo.loc[dt, f"precipitation_sum_lag{HORIZON_DAYS}"] = cuaca_all.loc[lag_dt, "precipitation_sum"]
                future_exo.loc[dt, f"relative_humidity_2m_mean_lag{HORIZON_DAYS}"] = cuaca_all.loc[lag_dt, "relative_humidity_2m_mean"]
                future_exo.loc[dt, f"wind_speed_10m_max_lag{HORIZON_DAYS}"] = cuaca_all.loc[lag_dt, "wind_speed_10m_max"]
    except Exception as e:
        print(f"[INFO] Memakai fallback rata-rata cuaca 7 hari terakhir ({e})")

    return future_exo


def jalankan_prediksi_multi_horizon(sync_realtime: bool = True) -> None:
    # 1. Sinkronisasi data real-time sebelum prediksi (otomatis fallback lokal jika offline)
    if sync_realtime:
        try:
            update_cuaca_openmeteo()
            update_harga_cabai()
        except Exception as e:
            print(f"[PERINGATAN] Gagal sinkronisasi online ({e}), melanjutkan dengan data lokal.")

    # 2. Muat dataset terbaru
    file_harga = cari_file_harga()
    file_cuaca = cari_file_cuaca()
    df_raw, df_feat, exo_cols = siapkan_dataset(file_harga, file_cuaca, HORIZON_DAYS)

    split_idx = int(len(df_feat) * TRAIN_RATIO)
    test_df = df_feat.iloc[split_idx:]
    future_exo_30 = buat_fitur_masa_depan(df_raw, n_days=30)

    target_horizons = {
        "1 Hari Ke Depan (t+1)": 1,
        "1 Minggu Ke Depan (t+7)": 7,
        "1 Bulan Ke Depan (t+30)": 30
    }

    output_dir = os.path.join(BASE_DIR, "outputs")
    os.makedirs(output_dir, exist_ok=True)

    tanggal_akhir_data = pd.DatetimeIndex(df_raw.index)[-1].date()
    print("\n=== SISTEM PERINGATAN DINI MULTI-HORIZON HARGA CABAI KOTA CILEGON ===")
    print(f"Data Aktual Terakhir : {tanggal_akhir_data}\n")

    for komoditas, cfg in KOMODITAS_CONFIG.items():
        if not os.path.exists(cfg["folder_model"]):
            raise FileNotFoundError(
                f"Folder model '{cfg['folder_model']}' belum ditemukan. "
                "Jalankan 'python train_sarimax_lstm.py' terlebih dahulu."
            )

        model = SarimaxLSTMModel.load(cfg["folder_model"])
        _, _, sarimax_state_res, combined_resid_scaled = model.evaluate_rolling(
            test_y=test_df[komoditas],
            test_exog=test_df[exo_cols]
        )

        # Hitung prediksi 30 hari sekaligus
        df_pred_30 = model.predict_multi_horizon(
            sarimax_state_res=sarimax_state_res,
            recent_resid_scaled=combined_resid_scaled,
            future_exog_df=future_exo_30
        )

        slug = komoditas.lower().replace(" ", "_")
        df_pred_30.to_csv(os.path.join(output_dir, f"proyeksi_30hari_{slug}.csv"))

        harga_terakhir = float(df_raw[komoditas].iloc[-1])
        print(f"[{komoditas.upper()}] | Harga Terakhir: Rp{harga_terakhir:,.0f}/kg")

        for label, h in target_horizons.items():
            subset = df_pred_30[df_pred_30["Horizon_Hari"] == h]
            tgl = pd.DatetimeIndex(subset.index)[0].date()
            pred = float(subset["Prediksi_Hybrid"].iloc[0])
            selisih = pred - harga_terakhir
            status = status_peringatan_dini(pred, cfg["ambang_waspada"], cfg["ambang_operasi_pasar"])
            print(f"  - {label:25s} ({tgl}) : Rp{pred:,.0f}/kg ({selisih:+,.0f}) -> {status}")
        print()


if __name__ == "__main__":
    jalankan_prediksi_multi_horizon(sync_realtime=True)