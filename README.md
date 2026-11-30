# Siaga Cabai: Dashboard Peringatan Dini Harga Cabai Kota Cilegon

Dashboard web untuk membaca status harga cabai, proyeksi 30 hari, dan hasil evaluasi model hibrid SARIMAX-LSTM. Data berasal dari berkas harga dan cuaca di `documentation/sarimax_lstm/`. Script `npm run data` menyusun data ringkas, lalu Next.js menampilkan seluruh halaman sebagai halaman statis.

Project ini bagian dari studi kasus ketahanan pangan Kota Cilegon, Program Studi Informatika, Fakultas Teknik, Universitas Sultan Ageng Tirtayasa, 2026.

## Ringkasan

| Bagian | Keterangan |
| --- | --- |
| Komoditas | Cabai Rawit Merah dan Cabai Merah Besar |
| Wilayah | Kota Cilegon, Banten |
| Data harga | PIHPS Nasional, Bank Indonesia |
| Data cuaca | Open-Meteo, arsip dan prakiraan |
| Model | Hybrid SARIMAX-LSTM |
| Horizon proyeksi | 30 hari |
| Status | Normal, Waspada, Siaga |
| Tema | Terang dan gelap |
| Stack | Next.js 16, React 19, TypeScript |

Snapshot data terakhir pada README ini:

- Harga dan cuaca: 1 Januari 2022 sampai 30 November 2026, 1.795 hari, tanpa tanggal hilang.
- Proyeksi: 1 sampai 30 Desember 2026.
- Data uji: 358 hari, 8 Desember 2025 sampai 30 November 2026.
- Rawit merah: Rp74.000 per kg, status waspada.
- Merah besar: Rp53.150 per kg, status normal.

## Fitur

### Ringkasan

- Status harga terakhir untuk dua komoditas.
- Posisi harga terhadap ambang waspada dan operasi pasar.
- Perubahan harga 7, 30, dan 365 hari.
- Sparkline harga 2026.
- Proyeksi hari ke-1, ke-7, dan ke-30.
- Rekomendasi tindakan yang mengikuti status dan hasil proyeksi.
- Catatan jujur tentang performa model pada data uji.

### Prediksi 30 hari

- Grafik harga historis dan proyeksi per komoditas.
- Simulasi ambang waspada dan operasi pasar.
- Jumlah hari per status berdasarkan ambang yang dipilih.
- Tabel 30 hari berisi nilai SARIMAX, koreksi LSTM, dan nilai hibrid.
- Unduhan CSV proyeksi dan CSV evaluasi.
- Penjelasan fitur, asumsi, dan hal yang tidak tercakup model.

### Evaluasi model

- Metrik MAE, RMSE, MAPE, dan R² untuk model hibrid dan SARIMAX tunggal.
- Perbandingan performa per komoditas.
- Grafik harga aktual dan hasil prediksi.
- Distribusi error per bulan.
- Unduhan CSV hasil evaluasi.
- Penjelasan struktur SARIMAX dan LSTM.

### Faktor dan data

- Grafik cuaca harian dan harga.
- Korelasi perubahan harga dengan curah hujan, suhu, kelembapan, dan angin pada lag 1, 3, dan 7 hari.
- Analisis jendela hari besar 14 hari sebelum sampai 3 hari sesudah puncak.
- Harga bulanan 2026.
- Pemeriksaan kelengkapan tanggal harga dan cuaca.

### Metode dan laporan

- Alur masalah, data, model, keluaran, pengguna, dan manfaat.
- Formula model hibrid.
- Tabel ambang per komoditas.
- Batasan penggunaan.
- Sumber data dan nama berkas.
- Tim penyusun.

### Aksesibilitas dan tampilan

- Skip link menuju konten utama.
- Navigasi dengan penanda halaman aktif.
- Menu seluler memakai elemen `dialog`.
- Tombol tema dengan preferensi sistem dan penyimpanan lokal.
- Warna status tidak menjadi satu-satunya pembeda, label teks tetap ditampilkan.
- Grafik memakai SVG dan nilai dapat dibaca dari tabel atau tooltip.
- Animasi dikurangi saat `prefers-reduced-motion` aktif.
- Tata letak responsif dari 320 px sampai desktop.
- Mode gelap memakai latar hitam, bukan hijau gelap.

## Tumpukan teknologi

- **Next.js 16.4.6** dengan App Router.
- **React 19.3.0**.
- **TypeScript**.
- **Tailwind CSS 4** melalui loader Turbopack, dengan token dan komponen pada `app/globals.css`.
- **next/font** untuk Archivo dan Bitter.
- **SVG kustom** untuk grafik. Tidak ada library chart.
- **Node.js script** untuk menyusun data dashboard.

Tidak ada database, API route, autentikasi, atau layanan pihak ketiga saat runtime. Dashboard membaca `data/dashboard.json` pada saat build.

## Struktur project

```text
.
├─ app/
│  ├─ page.tsx                 # Ringkasan
│  ├─ prediksi/page.tsx        # Proyeksi dan simulasi ambang
│  ├─ evaluasi/page.tsx        # Metrik dan grafik evaluasi
│  ├─ faktor/page.tsx          # Cuaca, korelasi, hari besar, data
│  ├─ tentang/page.tsx         # Metode, sumber, batasan, tim
│  ├─ layout.tsx               # Metadata, font, tema awal
│  ├─ globals.css              # Token warna, layout, komponen
│  ├─ loading.tsx              # Status memuat
│  ├─ error.tsx                # Batas error
│  └─ not-found.tsx            # Halaman 404
├─ components/
│  ├─ app-shell.tsx            # Sidebar, navigasi, tema, footer
│  ├─ overview-chart.tsx       # Grafik ringkasan
│  ├─ time-series-chart.tsx    # Grafik garis dan tooltip
│  ├─ sparkline.tsx            # Grafik mini
│  ├─ forecast-explorer.tsx    # Tab komoditas dan simulasi ambang
│  ├─ eval-explorer.tsx        # Tab metrik dan grafik evaluasi
│  ├─ holiday-explorer.tsx     # Tab analisis hari besar
│  └─ weather-evidence.tsx     # Tab cuaca dan korelasi
├─ data/
│  └─ dashboard.json           # Data hasil generate, jangan diedit manual
├─ documentation/
│  └─ sarimax_lstm/            # Data, script Python, model, dan output
├─ lib/
│  ├─ data.ts                  # Tipe data dan helper rekomendasi
│  └─ format.ts                # Format Rupiah, tanggal, status
├─ public/
│  └─ data/                    # Salinan CSV untuk unduhan
├─ scripts/
│  └─ build-dashboard-data.mjs # Penyusun data/dashboard.json
└─ README.md
```

## Alur data

1. `documentation/sarimax_lstm/update_realtime_data.py` memperbarui harga dari PIHPS Bank Indonesia dan cuaca dari Open-Meteo.
2. `train_sarimax_lstm.py` melatih model dan menyimpan artefak ke `saved_models/`.
3. `predict_ews.py` membuat proyeksi 30 hari. Prakiraan cuaca dipakai untuk t+1 sampai t+16. Hari ke-17 sampai ke-30 memakai rata-rata tujuh hari terakhir.
4. Keluaran evaluasi dan proyeksi disimpan sebagai CSV di `documentation/sarimax_lstm/outputs/`.
5. `npm run data` membaca CSV sumber, menghitung metrik dan analisis, lalu menulis `data/dashboard.json`.
6. Script yang sama menyalin CSV sumber ke `public/data/` agar bisa diunduh.
7. Next.js membaca `data/dashboard.json` saat build dan menghasilkan halaman statis.

Karena data dibaca saat build, perubahan CSV tidak langsung terlihat di build produksi. Jalankan ulang `npm run data` dan `npm run build` setelah data atau model diperbarui.

## Sumber data

| Berkas | Isi |
| --- | --- |
| `documentation/sarimax_lstm/harga_cabai_cilegon_cleaned.csv` | Harga harian Cabai Merah Besar dan Cabai Rawit Merah, ditambah fitur kalender |
| `documentation/sarimax_lstm/data_cuaca_cilegon_2022_2026.csv` | Suhu, curah hujan, kelembapan, dan kecepatan angin harian |
| `documentation/sarimax_lstm/outputs/hasil_prediksi_<slug>.csv` | Harga aktual, prediksi SARIMAX, koreksi residual LSTM, dan prediksi hibrid pada data uji |
| `documentation/sarimax_lstm/outputs/proyeksi_30hari_<slug>.csv` | Proyeksi 30 hari per horizon |
| `documentation/sarimax_lstm/train_sarimax_lstm.py` | Konfigurasi ambang, orde model, fitur eksogen, dan puncak hari besar |
| `documentation/sarimax_lstm/saved_models/` | Artefak model SARIMAX dan LSTM per komoditas |

Slug yang dipakai:

- `cabai_rawit_merah`
- `cabai_merah_besar`

Kolom CSV evaluasi: `Tanggal`, `Harga_Aktual`, `Prediksi_SARIMAX`, `Koreksi_Residual_LSTM`, `Prediksi_Hybrid`.

Kolom CSV proyeksi: `Tanggal`, `Horizon_Hari`, `Prediksi_SARIMAX`, `Koreksi_Residual_LSTM`, `Prediksi_Hybrid`.

## Model

Model hibrid menjumlahkan komponen linear dan koreksi residual non-linear:

```text
L(t) = SARIMAX(harga, cuaca, kalender)
y(t) = L(t) + N(t)
```

- `L(t)` adalah prediksi SARIMAX.
- `N(t)` adalah koreksi residual dari LSTM.
- `y(t)` adalah prediksi hibrid.

Konfigurasi yang dipakai:

| Parameter | Nilai |
| --- | --- |
| Orde SARIMAX | (1, 1, 1) |
| Orde musiman | (1, 0, 1, 7) |
| Jendela LSTM | 14 hari |
| Unit LSTM | 64 |
| Unit dense | 32 |
| Dropout | 0,2 |
| Epoch | 80 |
| Batch size | 32 |
| Rasio latih | 0,8 |
| Fitur eksogen | 8 |

Fitur eksogen:

1. Hari dalam pekan
2. Bulan
3. Akhir pekan
4. Hari besar
5. Suhu rata-rata lag 1
6. Curah hujan lag 1
7. Kelembapan lag 1
8. Kecepatan angin lag 1

Fitur cuaca digeser satu hari agar model tidak memakai nilai masa depan. Puncak hari besar yang dipakai adalah Idulfitri dan Iduladha 2022 sampai 2026.

### Ambang status

| Komoditas | Normal | Waspada | Siaga |
| --- | --- | --- | --- |
| Cabai Rawit Merah | di bawah Rp70.000 | Rp70.000 sampai Rp74.999 | Rp75.000 ke atas |
| Cabai Merah Besar | di bawah Rp55.000 | Rp55.000 sampai Rp59.999 | Rp60.000 ke atas |

Ambang adalah batas sinyal, bukan keputusan otomatis. Operasi pasar tetap mempertimbangkan stok, anggaran, dan kondisi lapangan.

## Hasil snapshot

Angka berikut berasal dari data uji 358 hari dan keluaran model terakhir.

| Komoditas | MAPE hibrid | MAPE SARIMAX | MAE hibrid | MAE SARIMAX | R² hibrid | R² SARIMAX |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cabai Rawit Merah | 2,16% | 2,12% | 1.637,1 | 1.612,6 | 0,9631 | 0,9633 |
| Cabai Merah Besar | 1,65% | 1,62% | 809,6 | 797,6 | 0,9671 | 0,9674 |

Pada periode uji ini, SARIMAX tunggal memiliki error sedikit lebih rendah daripada hibrid. Koreksi residual LSTM belum menurunkan error agregat. Dashboard menampilkan angka tersebut apa adanya, bukan hasil benchmark dari studi lain.

## Menjalankan project

Prasyarat:

- Node.js dan npm.
- Python dengan pandas, numpy, statsmodels, scikit-learn, tensorflow, keras, matplotlib, dan requests jika ingin menjalankan ulang pipeline model.

Instalasi:

```bash
npm install
```

Susun data dashboard dari CSV sumber:

```bash
npm run data
```

Jalankan server pengembangan:

```bash
npm run dev
```

Build dan jalankan versi produksi:

```bash
npm run build
npm start
```

Pemeriksaan kode:

```bash
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
```

Perintah tersebut memakai paket lokal tanpa bergantung pada `npx`.

Di Windows PowerShell yang memblokir `npm.ps1`, gunakan `npm.cmd`:

```powershell
npm.cmd run data
npm.cmd run dev
npm.cmd run build
```

## Memperbarui data

1. Perbarui data dan model dari folder `documentation/sarimax_lstm/`.
2. Jalankan pipeline Python jika perlu:

   ```bash
   cd documentation/sarimax_lstm
   python predict_ews.py
   ```

3. Kembali ke root project, lalu jalankan:

   ```bash
   npm run data
   ```

4. Periksa keluaran terminal: rentang tanggal, jumlah tanggal hilang, harga terakhir, dan MAPE.
5. Jalankan `npm run build` untuk build produksi.
6. Buka dashboard dan periksa tanggal, nama komoditas, metrik, status, serta tautan unduhan.

### Menambah atau mengganti komoditas

Konfigurasi komoditas berada di dua tempat dan harus tetap sinkron:

1. `documentation/sarimax_lstm/train_sarimax_lstm.py` pada `KOMODITAS_CONFIG`.
2. `scripts/build-dashboard-data.mjs` pada `COMMODITIES`, termasuk kunci, nama, slug, kolom CSV, ambang, dan folder model.

Kunci komoditas juga dipakai pada `lib/data.ts` dan tipe komponen. Setelah mengubah konfigurasi, jalankan ulang `npm run data`, lalu periksa tipe dengan `node node_modules/typescript/bin/tsc --noEmit`.

## Format data dashboard

`data/dashboard.json` memiliki bagian utama:

| Kunci | Isi |
| --- | --- |
| `meta` | Rentang data, rentang proyeksi, sumber, konfigurasi model, kualitas data, tim |
| `commodities` | Data per komoditas: status, harga, statistik, proyeksi, evaluasi, korelasi, hari besar |
| `weather` | Data cuaca harian untuk grafik |
| `days` | Penanda hari besar dan puncak |
| `holidayPeaks` | Daftar tanggal puncak hari besar |

Contoh potongan data komoditas:

```json
{
  "key": "rawit",
  "name": "Cabai Rawit Merah",
  "thresholds": { "waspada": 70000, "operasiPasar": 75000 },
  "status": "kuning",
  "current": { "date": "2026-11-30", "price": 74000 },
  "forecast": [
    {
      "date": "2026-12-01",
      "horizon": 1,
      "sarimax": 74367.6,
      "lstm": 172.2,
      "hybrid": 74539.9,
      "status": "kuning"
    }
  ]
}
```

Jangan mengedit `data/dashboard.json` secara manual karena file tersebut ditimpa setiap kali `npm run data` dijalankan.

## Catatan desain

- Warna hijau, kuning, dan merah hanya dipakai untuk status data, bukan sebagai warna merek utama.
- Tema gelap memakai latar `#000000` dan panel abu netral.
- Grafik dibuat dengan SVG agar ringan dan tidak menambah dependensi.
- Tooltip grafik menampilkan tanggal dan nilai tiap seri.
- Tabel proyeksi tetap tersedia sebagai alternatif grafik.
- Format angka memakai `Intl.NumberFormat` dengan locale `id-ID`.
- Tanggal diperlakukan sebagai UTC agar tidak bergeser satu hari.

## Batasan

- Model memakai harga, cuaca, dan kalender. Model tidak memakai data stok, distribusi, biaya angkut, atau kebijakan pasar.
- Kejadian mendadak seperti bencana, perubahan kebijakan, atau gangguan distribusi tidak dapat diprediksi dari pola historis.
- Prakiraan cuaca hanya tersedia untuk sebagian horizon. Sisa horizon memakai rata-rata tujuh hari terakhir.
- Akurasi bergantung pada kelengkapan pencatatan harga harian.
- Hasil prediksi adalah peringatan awal, bukan pengganti keputusan lapangan.
- Model perlu dilatih ulang ketika pola pasar berubah.

## Tim penyusun

- Emejleano Rusmin Nggepo, 3337230024
- Murfid Muhyiddin, 3337230017
- M Andi Setya Rahman, 3337230018
- Ilham Maulana, 3337230023
- Muhammad Faiz Bintang Pratama, 3337230040
- Muhammad Daffi Maulana, 3337230080

