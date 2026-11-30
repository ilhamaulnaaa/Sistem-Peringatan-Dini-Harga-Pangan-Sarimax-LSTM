import type { Metadata } from "next";
import { ForecastExplorer } from "@/components/forecast-explorer";
import {
  data,
  formatLongDate,
  formatRupiah,
  formatShortDate,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Prediksi 30 hari",
  description:
    "Tabel dan grafik proyeksi harga cabai Kota Cilegon 30 hari ke depan, lengkap dengan simulasi ambang.",
};

export default function PrediksiPage() {
  const items = [data.commodities.rawit, data.commodities.besar];

  return (
    <main id="konten" className="page">
      <header className="page-head">
        <div>
          <h1>Proyeksi harga dan simulasi ambang</h1>
          <p className="page-lede">
            Bandingkan proyeksi hibrid dengan komponen SARIMAX, uji ambang waspada
            dan operasi pasar, lalu periksa hari pertama yang berpotensi memicu
            intervensi.
          </p>
        </div>
        <dl className="page-meta">
          <div className="meta-item">
            <dt>Periode proyeksi</dt>
            <dd>
              {formatShortDate(data.meta.forecastRange.start)} sampai{" "}
              {formatShortDate(data.meta.forecastRange.end)}
            </dd>
          </div>
          <div className="meta-item">
            <dt>Dasar prediksi</dt>
            <dd>Data sampai {formatLongDate(data.meta.dataRange.end)}</dd>
          </div>
          <div className="meta-item">
            <dt>Ambang resmi rawit</dt>
            <dd>
              {formatRupiah(data.commodities.rawit.thresholds.waspada)} /{" "}
              {formatRupiah(data.commodities.rawit.thresholds.operasiPasar)}
            </dd>
          </div>
        </dl>
      </header>

      <ForecastExplorer
        items={items.map((commodity) => ({
          key: commodity.key,
          name: commodity.name,
          shortName: commodity.shortName,
          slug: commodity.slug,
          current: commodity.current,
          thresholds: commodity.thresholds,
          priceSeries: commodity.priceSeries.slice(-90),
          forecast: commodity.forecast,
        }))}
      />

      <section className="section" aria-labelledby="asumsi">
        <div className="section-head">
          <div>
            <h2 id="asumsi">Asumsi dan batas interpretasi</h2>
            <p>
              Proyeksi ini memakai fitur yang sudah ditetapkan dalam berkas model.
              Nilainya bukan ramalan cuaca atau keputusan kebijakan.
            </p>
          </div>
        </div>
        <div className="grid-2">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Fitur yang dipakai</h3>
                <p>Delapan variabel eksogen pada model.</p>
              </div>
            </div>
            <div className="panel-body">
              <dl className="fact-list">
                <div className="fact">
                  <dt>Kalender</dt>
                  <dd>Hari ke-, bulan, akhir pekan, dan penanda hari besar.</dd>
                </div>
                <div className="fact">
                  <dt>Cuaca</dt>
                  <dd>
                    Suhu, curah hujan, kelembapan, dan kecepatan angin dengan jeda
                    satu hari.
                  </dd>
                </div>
                <div className="fact">
                  <dt>Horizon</dt>
                  <dd>
                    Prakiraan cuaca Open-Meteo dipakai untuk t+1 sampai t+16. Hari
                    ke-17 sampai ke-30 memakai rata-rata tujuh hari terakhir agar
                    stabil.
                  </dd>
                </div>
                <div className="fact">
                  <dt>Residual</dt>
                  <dd>
                    LSTM mempelajari pola non-linear pada selisih SARIMAX, lalu
                    koreksinya ditambahkan secara rekursif.
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Yang tidak tercakup</h3>
                <p>Batasan yang perlu diperiksa sebelum mengambil keputusan.</p>
              </div>
            </div>
            <div className="panel-body">
              <ul className="prose-block" style={{ maxWidth: "none" }}>
                <li>
                  Data stok riil, pasokan dari sentra produksi, dan biaya distribusi
                  tidak menjadi input model.
                </li>
                <li>
                  Guncangan mendadak seperti bencana, perubahan kebijakan, atau
                  penutupan jalur distribusi tidak dapat diprediksi dari pola historis.
                </li>
                <li>
                  Harga yang dimodelkan adalah rata-rata pasar tradisional kota, bukan
                  harga per pasar atau per pedagang.
                </li>
                <li>
                  Ambang waspada dan operasi pasar adalah asumsi dinas. Perubahan
                  ambang mengubah status, bukan nilai proyeksi.
                </li>
              </ul>
              <p className="note" style={{ marginTop: 16 }}>
                <strong>Gunakan sebagai peringatan awal.</strong> Cocokkan proyeksi
                dengan pantauan harga hari ini dan informasi lapangan sebelum
                menjadwalkan operasi pasar.
              </p>
            </div>
          </div>
        </div>
        <p className="footnote">
          Unduhan CSV berisi nilai proyeksi asli dari model. Simulasi ambang hanya
          berjalan di halaman ini dan tidak mengubah berkas.
        </p>
      </section>
    </main>
  );
}
