import os
import time
from typing import Any, Optional
from urllib.parse import quote
import requests
import pandas as pd
from datetime import datetime, timedelta

__all__ = [
    "update_cuaca_openmeteo",
    "update_harga_cabai",
    "ambil_prakiraan_cuaca_cilegon",
    "fetch_harga_bi_pihps_cilegon",
]

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

FILE_HARGA_CANDIDATES = [
    os.path.join(DATA_DIR, "harga_cabai_cilegon_cleaned_2.csv"),
    os.path.join(DATA_DIR, "harga_cabai_cilegon_cleaned.csv"),
    os.path.join(BASE_DIR, "harga_cabai_cilegon_cleaned_2.csv"),
    os.path.join(BASE_DIR, "harga_cabai_cilegon_cleaned.csv"),
]
FILE_CUACA_CANDIDATES = [
    os.path.join(DATA_DIR, "data_cuaca_cilegon_2022_2026.csv"),
    os.path.join(BASE_DIR, "data_cuaca_cilegon_2022_2026.csv"),
]

# Koordinat Kota Cilegon (Pasar Kranggot / Pusat Kota)
CILEGON_LAT = -6.0025
CILEGON_LON = 106.0111

# Konfigurasi Endpoint Resmi PIHPS Nasional (Bank Indonesia)
BI_PIHPS_HOME_URL = "https://www.bi.go.id/hargapangan"
BI_PIHPS_HISTOGRAM_URL = "https://www.bi.go.id/hargapangan/WebSite/Home/GetHistogramData"
BI_PROV_BANTEN_ID = 11
BI_COMMODITY_MAP = {
    "Cabai Merah Besar": "7_13",   # Cabai Merah Besar (PIHPS 7_13)
    "Cabai Rawit Merah": "8_16",   # Cabai Rawit Merah (PIHPS 8_16)
}
BULAN_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _cari_file_harga() -> str:
    for path in FILE_HARGA_CANDIDATES:
        if os.path.exists(path):
            return path
    raise FileNotFoundError(f"File harga tidak ditemukan. Cek salah satu dari: {FILE_HARGA_CANDIDATES}")


def _cari_file_cuaca() -> str:
    for path in FILE_CUACA_CANDIDATES:
        if os.path.exists(path):
            return path
    raise FileNotFoundError(f"File cuaca tidak ditemukan. Cek salah satu dari: {FILE_CUACA_CANDIDATES}")


def _normalisasi_kolom_harga(df_harga: pd.DataFrame) -> pd.DataFrame:
    """Memastikan kolom kode PIHPS 7_13 bernama 'Cabai Merah Besar'."""
    if "Cabai Merah Keriting" in df_harga.columns and "Cabai Merah Besar" not in df_harga.columns:
        df_harga = df_harga.rename(columns={"Cabai Merah Keriting": "Cabai Merah Besar"})
    return df_harga


def _format_tanggal_bi(dt: datetime | pd.Timestamp) -> str:
    """Format tanggal sesuai standar query BI PIHPS, misal: '30 Nov 2026'."""
    return f"{dt.day:02d} {BULAN_EN[dt.month - 1]} {dt.year}"


def _parse_harga_numerik(val: Any) -> Optional[float]:
    """Konversi nilai harga dari JSON BI PIHPS (angka atau string format Rupiah) ke float."""
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        num = float(val)
        return num if num > 0 else None
    if isinstance(val, str):
        cleaned = val.strip().replace("Rp.", "").replace("Rp", "").replace(" ", "")
        if not cleaned or cleaned == "-":
            return None
        if "." in cleaned and "," in cleaned:
            cleaned = cleaned.replace(".", "").replace(",", ".")
        elif "." in cleaned:
            parts = cleaned.split(".")
            if len(parts[-1]) == 3:
                cleaned = cleaned.replace(".", "")
        elif "," in cleaned:
            parts = cleaned.split(",")
            if len(parts[-1]) == 3:
                cleaned = cleaned.replace(",", "")
            else:
                cleaned = cleaned.replace(",", ".")
        try:
            num = float(cleaned)
            return num if num > 0 else None
        except ValueError:
            return None
    return None


def _ekstrak_harga_bi_dari_histogram(payload: Any, prov_id: int = BI_PROV_BANTEN_ID) -> Optional[float]:
    """
    Mengekstrak harga ('Nilai') dari respons JSON GetHistogramData BI PIHPS.
    Endpoint GetHistogramData dengan provId=11 mengembalikan objek tingkat provinsi:
    [{'ProvID': 11, 'Provinsi': 'Banten', 'Tanggal': '30 Nov 26', 'Nilai': 53150.0, ...}]
    """
    records: list[dict[str, Any]] = []
    if isinstance(payload, list):
        records = [item for item in payload if isinstance(item, dict)]
    elif isinstance(payload, dict):
        for k, v in payload.items():
            if str(k).lower() == "data" and isinstance(v, list):
                records = [item for item in v if isinstance(item, dict)]
                break

    # 1. Prioritas pertama jika respons memuat level Kabupaten/Kota Cilegon
    for item in records:
        item_lower = {str(k).lower(): v for k, v in item.items()}
        wilayah = str(
            item_lower.get("regencyname")
            or item_lower.get("regency_name")
            or item_lower.get("namawilayah")
            or item_lower.get("kabkota")
            or item_lower.get("kota")
            or ""
        ).lower()
        if "cilegon" in wilayah:
            for key in ("nilai", "value", "harga", "y", "price"):
                if key in item_lower:
                    parsed = _parse_harga_numerik(item_lower[key])
                    if parsed is not None:
                        return parsed

    # 2. Ambil entri Provinsi Banten (ProvID == 11 / Provinsi == 'Banten')
    for item in records:
        item_lower = {str(k).lower(): v for k, v in item.items()}
        item_prov_id = item_lower.get("provid")
        item_prov_name = str(item_lower.get("provinsi") or "").lower()
        if item_prov_id == prov_id or str(item_prov_id) == str(prov_id) or "banten" in item_prov_name:
            for key in ("nilai", "value", "harga", "y", "price"):
                if key in item_lower:
                    parsed = _parse_harga_numerik(item_lower[key])
                    if parsed is not None:
                        return parsed

    return None


def _buat_session_bi() -> requests.Session:
    """Membuat sesi HTTP dan mengambil cookie awal dari halaman utama PIHPS BI."""
    session = requests.Session()
    session.headers.update({
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
    })
    try:
        session.get(BI_PIHPS_HOME_URL, timeout=15)
    except Exception:
        pass
    return session


def _fetch_via_playwright(tanggal_bi: str) -> Optional[dict[str, float]]:
    """Fallback menggunakan browser headless Playwright jika HTTP client standar gagal."""
    try:
        from playwright.sync_api import sync_playwright  # type: ignore
    except ImportError:
        return None

    hasil: dict[str, float] = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(locale="id-ID")
            page = context.new_page()
            page.goto(BI_PIHPS_HOME_URL, wait_until="domcontentloaded", timeout=25000)

            for nama_komoditas, kode_komoditas in BI_COMMODITY_MAP.items():
                ts_ms = int(time.time() * 1000)
                api_url = (
                    f"{BI_PIHPS_HISTOGRAM_URL}?tanggal={quote(tanggal_bi)}"
                    f"&commodity={kode_komoditas}&priceType=1&isPasokan=1&jenis=1&periode=1"
                    f"&provId={BI_PROV_BANTEN_ID}&_={ts_ms}"
                )
                resp = page.request.get(
                    api_url,
                    headers={
                        "Accept": "application/json, text/javascript, */*; q=0.01",
                        "Referer": BI_PIHPS_HOME_URL,
                        "X-Requested-With": "XMLHttpRequest",
                    },
                    timeout=15000
                )
                if resp.ok:
                    harga = _ekstrak_harga_bi_dari_histogram(resp.json())
                    if harga is not None:
                        hasil[nama_komoditas] = harga
            browser.close()
    except Exception:
        return None

    return hasil if len(hasil) == len(BI_COMMODITY_MAP) else None


def fetch_harga_bi_pihps_cilegon(
    target_dt: datetime | pd.Timestamp,
    session: Optional[requests.Session] = None,
    debug: bool = False
) -> Optional[dict[str, float]]:
    """
    Mengambil harga Pasar Tradisional (priceType=1) Provinsi Banten / Kota Cilegon (provId=11)
    dari endpoint resmi BI PIHPS GetHistogramData untuk:
      - Cabai Merah Besar (commodity=7_13)
      - Cabai Rawit Merah (commodity=8_16)
    """
    tanggal_bi = _format_tanggal_bi(target_dt)
    sess = session or _buat_session_bi()
    xhr_headers = {
        "Accept": "application/json, text/javascript, */*; q=0.01",
        "Referer": BI_PIHPS_HOME_URL,
        "X-Requested-With": "XMLHttpRequest",
    }

    hasil: dict[str, float] = {}
    for nama_komoditas, kode_komoditas in BI_COMMODITY_MAP.items():
        params = {
            "tanggal": tanggal_bi,
            "commodity": kode_komoditas,
            "priceType": 1,
            "isPasokan": 1,
            "jenis": 1,
            "periode": 1,
            "provId": BI_PROV_BANTEN_ID,
            "_": int(time.time() * 1000),
        }
        try:
            resp = sess.get(BI_PIHPS_HISTOGRAM_URL, params=params, headers=xhr_headers, timeout=15)
            if resp.status_code != 200:
                if debug:
                    print(f"    [DEBUG BI {kode_komoditas}] HTTP {resp.status_code}")
                continue
            payload = resp.json()
            harga = _ekstrak_harga_bi_dari_histogram(payload)
            if harga is not None:
                hasil[nama_komoditas] = harga
            elif debug:
                print(f"    [DEBUG BI {kode_komoditas}] Respons JSON tidak terbaca: {str(payload)[:250]}")
        except Exception as exc:
            if debug:
                print(f"    [DEBUG BI {kode_komoditas}] Error: {exc}")
            continue

    if len(hasil) == len(BI_COMMODITY_MAP):
        return hasil

    return _fetch_via_playwright(tanggal_bi)


def update_cuaca_openmeteo() -> pd.DataFrame:
    """
    Menarik data cuaca harian terbaru Kota Cilegon dari Open-Meteo API
    mulai dari tanggal setelah baris terakhir di CSV hingga hari ini.
    """
    file_cuaca = _cari_file_cuaca()
    df_cuaca = pd.read_csv(file_cuaca)
    df_cuaca["Date"] = pd.to_datetime(df_cuaca["Date"])

    last_date = df_cuaca["Date"].max().date()
    today = datetime.now().date()

    if last_date >= today:
        print(f"[CUACA] Sudah up-to-date hingga {last_date}.")
        return df_cuaca

    start_str = (last_date + timedelta(days=1)).strftime("%Y-%m-%d")
    end_str = today.strftime("%Y-%m-%d")

    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": CILEGON_LAT,
        "longitude": CILEGON_LON,
        "daily": [
            "temperature_2m_mean",
            "precipitation_sum",
            "relative_humidity_2m_mean",
            "wind_speed_10m_max"
        ],
        "timezone": "Asia/Jakarta",
        "start_date": start_str,
        "end_date": end_str
    }

    resp = requests.get(url, params=params, timeout=20)
    resp.raise_for_status()
    daily = resp.json().get("daily", {})

    if not daily or "time" not in daily:
        print("[CUACA] Tidak ada data baru dari Open-Meteo.")
        return df_cuaca

    df_new = pd.DataFrame({
        "Date": pd.to_datetime(daily["time"]),
        "temperature_2m_mean": daily["temperature_2m_mean"],
        "precipitation_sum": daily["precipitation_sum"],
        "relative_humidity_2m_mean": daily["relative_humidity_2m_mean"],
        "wind_speed_10m_max": daily["wind_speed_10m_max"]
    })

    df_merged = (
        pd.concat([df_cuaca, df_new], ignore_index=True)
        .drop_duplicates(subset=["Date"], keep="last")
        .sort_values("Date")
    )
    df_merged["Date"] = pd.to_datetime(df_merged["Date"]).dt.strftime("%Y-%m-%d")
    df_merged.to_csv(file_cuaca, index=False)
    print(f"[CUACA] Berhasil menambahkan {len(df_new)} hari baru ({start_str} s.d. {end_str}).")
    return df_merged


def ambil_prakiraan_cuaca_cilegon(n_days: int = 16) -> pd.DataFrame:
    """
    Mengambil prakiraan cuaca aktual Kota Cilegon hingga 16 hari ke depan
    untuk menggantikan asumsi rata-rata pada prediksi multi-horizon.
    """
    n_days = min(n_days, 16)
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": CILEGON_LAT,
        "longitude": CILEGON_LON,
        "daily": [
            "temperature_2m_mean",
            "precipitation_sum",
            "relative_humidity_2m_mean",
            "wind_speed_10m_max"
        ],
        "timezone": "Asia/Jakarta",
        "forecast_days": n_days
    }
    resp = requests.get(url, params=params, timeout=20)
    resp.raise_for_status()
    daily = resp.json()["daily"]

    df_fc = pd.DataFrame({
        "Date": pd.to_datetime(daily["time"]),
        "temperature_2m_mean": daily["temperature_2m_mean"],
        "precipitation_sum": daily["precipitation_sum"],
        "relative_humidity_2m_mean": daily["relative_humidity_2m_mean"],
        "wind_speed_10m_max": daily["wind_speed_10m_max"]
    }).set_index("Date")
    return df_fc


def update_harga_cabai(refresh_today: bool = True, debug: bool = False) -> pd.DataFrame:
    """
    Memperbarui CSV harga cabai Kota Cilegon hingga hari ini menggunakan BI PIHPS.
    - Otomatis menyelaraskan kolom 'Cabai Merah Keriting' -> 'Cabai Merah Besar' (7_13).
    - Jika refresh_today=True, hari ini tetap dicek ulang ke BI PIHPS agar revisi harga
      intraday ikut tersinkronisasi.
    """
    file_harga = _cari_file_harga()
    df_harga = _normalisasi_kolom_harga(pd.read_csv(file_harga))
    df_harga["tanggal"] = pd.to_datetime(df_harga["tanggal"])

    last_date = df_harga["tanggal"].max().date()
    today = datetime.now().date()

    if last_date > today or (last_date == today and not refresh_today):
        df_harga["tanggal"] = pd.to_datetime(df_harga["tanggal"]).dt.strftime("%Y-%m-%d")
        df_harga.to_csv(file_harga, index=False)
        print(f"[HARGA] Sudah up-to-date hingga {last_date}.")
        return df_harga

    start_fetch = today if last_date == today else (last_date + timedelta(days=1))
    date_range = pd.date_range(start=start_fetch, end=today, freq="D")

    df_before = df_harga[df_harga["tanggal"].dt.date < start_fetch]
    ref_df = df_before if not df_before.empty else df_harga
    last_besar = float(ref_df["Cabai Merah Besar"].iloc[-1])
    last_rawit = float(ref_df["Cabai Rawit Merah"].iloc[-1])

    session = _buat_session_bi()
    rows = []
    for dt in date_range:
        tgl_str = dt.strftime("%Y-%m-%d")
        fetched = fetch_harga_bi_pihps_cilegon(dt, session=session, debug=debug)

        if fetched:
            last_besar = fetched["Cabai Merah Besar"]
            last_rawit = fetched["Cabai Rawit Merah"]
            sumber = "API BI PIHPS"
        else:
            sumber = "Forward-Fill (Libur/Belum Rilis)"

        hari_ke = dt.day_of_week
        rows.append({
            "tanggal": dt,
            "Cabai Merah Besar": last_besar,
            "Cabai Rawit Merah": last_rawit,
            "hari_ke": hari_ke,
            "bulan": dt.month,
            "is_akhir_pekan": 1 if hari_ke >= 5 else 0
        })
        print(f"  -> {tgl_str}: Rawit Rp{last_rawit:,.0f} | Merah Besar Rp{last_besar:,.0f} [{sumber}]")

    df_new = pd.DataFrame(rows)
    df_merged = (
        pd.concat([df_harga, df_new], ignore_index=True)
        .drop_duplicates(subset=["tanggal"], keep="last")
        .sort_values("tanggal")
    )
    df_merged["tanggal"] = pd.to_datetime(df_merged["tanggal"]).dt.strftime("%Y-%m-%d")
    df_merged.to_csv(file_harga, index=False)
    print(f"[HARGA] Berhasil memperbarui {len(df_new)} baris harga cabai.")
    return df_merged


if __name__ == "__main__":
    update_cuaca_openmeteo()
    update_harga_cabai(refresh_today=True, debug=False)