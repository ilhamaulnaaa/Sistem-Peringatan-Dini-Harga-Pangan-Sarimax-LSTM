import type { Metadata } from "next";
import Link from "next/link";
import {
  data,
  formatLongDate,
  formatRupiah,
  statusInfo,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Metode dan laporan",
  description:
    "Metode hibrid SARIMAX-LSTM, ambang peringatan, batasan, dan sumber data dashboard harga cabai Kota Cilegon.",
};

const STEPS = [
  {
    title: "Masalah",
    body: "Harga cabai Kota Cilegon berfluktuasi tajam dan sering melonjak menjelang hari besar. Respons kebijakan baru muncul setelah harga naik.",
  },
  {
    title: "Data",
    body: "Harga harian cabai dari PIHPS Bank Indonesia, cuaca harian dari Open-Meteo, kalender hari besar, dan hari dalam pekan.",
  },
  {
    title: "Model",
    body: "SARIMAX menangkap pola linear, musiman mingguan, dan pengaruh cuaca. LSTM mengoreksi residual non-linear.",
  },
  {
    title: "Keluaran",
    body: "Proyeksi 30 hari, status ambang waspada dan operasi pasar, serta rekomendasi waktu pemantauan.",
  },
  {
    title: "Pengguna",
    body: "Dinas Ketahanan Pangan dan Pertanian, Dinas Perdagangan, dan TPID Kota Cilegon.",
  },
  {
    title: "Manfaat",
    body: "Informasi lebih awal untuk menyiapkan pemantauan stok dan operasi pasar, bukan menggantikan keputusan lapangan.",
  },
];

export default function TentangPage() {
  const rawit = data.commodities.rawit;
  const besar = data.commodities.besar;

  return (
    <main id="konten" className="page">
      <header className="page-head">
        <div>
          <h1>Metode, ambang, dan batas penggunaan</h1>
          <p className="page-lede">
            Dashboard ini adalah bagian dari studi kasus ketahanan pangan Kota
            Cilegon. Isinya menjelaskan cara model bekerja, dari mana data berasal,
            dan bagian mana yang perlu diperiksa manusia.
          </p>
        </div>
        <dl className="page-meta">
          <div className="meta-item">
            <dt>Judul studi</dt>
            <dd>Analisis Fluktuasi Harga Cabai dan Rancangan Sistem Peringatan Dini</dd>
          </div>
          <div className="meta-item">
            <dt>Institusi</dt>
            <dd>Informatika, Fakultas Teknik, UNTIRTA</dd>
          </div>
          <div className="meta-item">
            <dt>Tahun</dt>
            <dd>2026</dd>
          </div>
        </dl>
      </header>

      <section className="section" style={{ marginTop: 24 }} aria-labelledby="latar">
        <div className="grid-2">
          <div className="prose-block">
            <h2 id="latar">Mengapa dashboard ini dibuat</h2>
            <p>
              Ketahanan pangan tidak hanya soal ketersediaan barang, tetapi juga
              stabilitas harga dan kemampuan rumah tangga membeli. Cabai termasuk
              komoditas yang harganya cepat berubah dan sering menjadi pendorong
              inflasi pangan.
            </p>
            <p>
              Di Kota Cilegon, lonjakan harga cabai menjelang Ramadan dan kemarau
              menuntut respons cepat. Operasi pasar memerlukan perkiraan kapan dan di
              mana harga akan naik, bukan laporan setelah harga melampaui batas.
            </p>
            <p>
              Sistem ini mengubah data harga, cuaca, dan kalender menjadi sinyal
              peringatan awal. Fokusnya adalah stabilitas harga dan akses pangan,
              bukan penambahan pasokan.
            </p>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Ringkasan data</h3>
                <p>Kondisi berkas yang dipakai dashboard.</p>
              </div>
            </div>
            <div className="panel-body">
              <dl className="fact-list">
                <div className="fact">
                  <dt>Harga</dt>
                  <dd>
                    {data.meta.quality.priceRows.toLocaleString("id-ID")} hari,{" "}
                    {formatLongDate(data.meta.dataRange.start)} sampai{" "}
                    {formatLongDate(data.meta.dataRange.end)}
                  </dd>
                </div>
                <div className="fact">
                  <dt>Cuaca</dt>
                  <dd>
                    Suhu, curah hujan, kelembapan, dan angin harian,{" "}
                    {data.meta.quality.weatherRows.toLocaleString("id-ID")} baris
                  </dd>
                </div>
                <div className="fact">
                  <dt>Data uji</dt>
                  <dd>{data.meta.quality.evaluationRows} hari terakhir, tidak dipakai saat latih</dd>
                </div>
                <div className="fact">
                  <dt>Model</dt>
                  <dd>
                    SARIMAX({data.meta.model.sarimaxOrder.join(",")}) dan musiman (
                    {data.meta.model.seasonalOrder.join(",")}), LSTM {data.meta.model.lstmUnits} unit
                  </dd>
                </div>
                <div className="fact">
                  <dt>Peramalan</dt>
                  <dd>{data.meta.forecastRange.start} sampai {data.meta.forecastRange.end}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="alur">
        <div className="section-head">
          <div>
            <h2 id="alur">Alur solusi</h2>
            <p>Enam tahap dari masalah hingga manfaat. Urutannya mengikuti alur rancangan solusi pada laporan.</p>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <div className="steps">
              {STEPS.map((step, index) => (
                <div className="step" key={step.title}>
                  <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="metode">
        <div className="section-head">
          <div>
            <h2 id="metode">Cara model menghitung proyeksi</h2>
            <p>Dua tahap yang digabungkan menjadi satu nilai prediksi.</p>
          </div>
        </div>
        <div className="grid-2">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Tahap satu: SARIMAX</h3>
                <p>Komponen linear dan musiman.</p>
              </div>
            </div>
            <div className="panel-body">
              <p className="hint" style={{ marginBottom: 10 }}>
                Model memakai orde non-musiman (1,1,1) dan musiman (1,0,1,7) dengan
                delapan variabel eksogen.
              </p>
              <div className="formula">
                <code>L(t) = SARIMAX(harga, cuaca, kalender)</code>
              </div>
              <p className="hint" style={{ marginTop: 10 }}>
                Variabel eksogen diskalakan hanya pada data latih untuk mencegah
                kebocoran data. Cuaca digeser satu hari agar tidak memakai nilai masa
                depan.
              </p>
            </div>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Tahap dua: LSTM</h3>
                <p>Koreksi pola non-linear pada residual.</p>
              </div>
            </div>
            <div className="panel-body">
              <p className="hint" style={{ marginBottom: 10 }}>
                Residual dihitung dari selisih harga aktual dan fitted value SARIMAX,
                lalu disusun menjadi jendela 14 hari.
              </p>
              <div className="formula">
                <code>y(t) = L(t) + N(t)</code>
              </div>
              <p className="hint" style={{ marginTop: 10 }}>
                Proyeksi 30 hari memakai forecast SARIMAX sekaligus, ditambah koreksi
                residual LSTM yang dihitung rekursif per hari.
              </p>
            </div>
          </div>
        </div>
        <p className="footnote">
          L adalah komponen linear SARIMAX, N adalah koreksi residual LSTM, dan y
          adalah harga hibrid yang diestimasi.
        </p>
      </section>

      <section className="section" aria-labelledby="ambang">
        <div className="section-head">
          <div>
            <h2 id="ambang">Ambang peringatan</h2>
            <p>Nilai ambang berasal dari konfigurasi model dan dapat berubah sesuai kebijakan dinas.</p>
          </div>
        </div>
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Ambang peringatan tiap komoditas</caption>
              <thead>
                <tr>
                  <th scope="col">Komoditas</th>
                  <th scope="col">Normal</th>
                  <th scope="col">Waspada</th>
                  <th scope="col">Siaga</th>
                  <th scope="col">Tindakan siaga</th>
                </tr>
              </thead>
              <tbody>
                {[rawit, besar].map((commodity) => (
                  <tr key={commodity.key}>
                    <td className="em">{commodity.name}</td>
                    <td>di bawah {formatRupiah(commodity.thresholds.waspada)}</td>
                    <td>
                      {formatRupiah(commodity.thresholds.waspada)} sampai{" "}
                      {formatRupiah(commodity.thresholds.operasiPasar - 1)}
                    </td>
                    <td>
                      {formatRupiah(commodity.thresholds.operasiPasar)} ke atas
                    </td>
                    <td style={{ textAlign: "left", whiteSpace: "normal" }}>
                      {statusInfo("merah").action}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="footnote">
          Label status hanya menunjukkan posisi harga terhadap ambang. Keputusan
          operasi pasar tetap mempertimbangkan stok, anggaran, dan kondisi lapangan.
        </p>
      </section>

      <section className="section" aria-labelledby="batasan">
        <div className="grid-2">
          <div className="prose-block">
            <h2 id="batasan">Batasan yang perlu dijaga</h2>
            <ul>
              <li>
                Akurasi bergantung pada kelengkapan pencatatan harga harian. Data
                yang kosong atau salah catat menurunkan ketepatan.
              </li>
              <li>
                Kejadian mendadak seperti bencana, perubahan kebijakan, atau gangguan
                distribusi tidak dapat diprediksi dari pola historis.
              </li>
              <li>
                Model perlu dilatih ulang ketika pola pasar berubah. Pengguna di dinas
                memerlukan pelatihan untuk membaca status dan metrik.
              </li>
              <li>
                Prediksi hanya berguna jika tersedia stok dan anggaran untuk
                bertindak. Sistem adalah pendukung keputusan, bukan pengganti.
              </li>
            </ul>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Sumber data</h3>
                <p>Berkas dan rujukan yang dipakai.</p>
              </div>
            </div>
            <div className="panel-body">
              <ul className="code-list">
                {data.meta.sources.map((source) => (
                  <span key={source}>{source}</span>
                ))}
                <span>Berkas harga_cabai_cilegon_cleaned.csv</span>
                <span>Berkas data_cuaca_cilegon_2022_2026.csv</span>
                <span>Keluaran proyeksi 30 hari per komoditas</span>
                <span>Pembaruan data: {data.meta.updateScript}</span>
              </ul>
              <p className="hint" style={{ marginTop: 14 }}>
                Skrip {data.meta.updateScript} menarik harga terbaru dari PIHPS Bank
                Indonesia dan cuaca dari Open-Meteo. Dashboard membaca berkas hasilnya
                dan tidak mengubah berkas sumber.
              </p>
              <Link className="btn btn-ghost btn-small" href="/faktor" style={{ marginTop: 14 }}>
                Periksa data dan faktor
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="tim">
        <div className="section-head">
          <div>
            <h2 id="tim">Tim penyusun</h2>
            <p>Nama dan NIM diambil dari laporan studi kasus.</p>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <div className="author-list">
              {data.meta.authors.map((author) => (
                <div className="author" key={author.name}>
                  <span>{author.name}</span>
                  <span>{author.nim}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="footnote">
          Dashboard disusun untuk Tugas Studi Kasus Ketahanan Pangan, Program Studi
          Informatika, Fakultas Teknik, Universitas Sultan Ageng Tirtayasa, 2026.
          Rujukan lengkap tersedia pada laporan.
        </p>
      </section>
    </main>
  );
}
