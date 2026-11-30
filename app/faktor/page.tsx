import type { Metadata } from "next";
import { HolidayExplorer } from "@/components/holiday-explorer";
import { WeatherEvidence } from "@/components/weather-evidence";
import {
  data,
  formatLongDate,
  formatRupiah,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Faktor dan data",
  description:
    "Pengaruh cuaca, periode hari besar, harga bulanan, dan kelengkapan data harga cabai Kota Cilegon.",
};

const VARIABLES = [
  "Curah hujan",
  "Suhu rata-rata",
  "Kelembapan",
  "Kecepatan angin",
] as const;

function correlation(
  commodity: (typeof data.commodities)["rawit"],
  variable: string,
  lag: number,
) {
  return (
    commodity.correlations.find(
      (row) => row.variable === variable && row.lag === lag,
    )?.r ?? 0
  );
}

export default function FaktorPage() {
  const rawit = data.commodities.rawit;
  const besar = data.commodities.besar;
  const weather = data.weather.slice(-210);
  const months = rawit.monthly2026;

  return (
    <main id="konten" className="page">
      <header className="page-head">
        <div>
          <h1>Faktor di balik pergerakan harga</h1>
          <p className="page-lede">
            Cuaca, kalender hari besar, dan pola bulanan membantu menjelaskan konteks
            harga cabai. Semua angka di halaman ini dihitung dari data model, bukan
            dari kutipan berita.
          </p>
        </div>
        <dl className="page-meta">
          <div className="meta-item">
            <dt>Rentang data</dt>
            <dd>
              {formatLongDate(data.meta.dataRange.start)} sampai{" "}
              {formatLongDate(data.meta.dataRange.end)}
            </dd>
          </div>
          <div className="meta-item">
            <dt>Cuaca</dt>
            <dd>{data.meta.quality.weatherRows} hari lengkap</dd>
          </div>
          <div className="meta-item">
            <dt>Hari besar</dt>
            <dd>{rawit.holidayAnalysis.length} periode 2022-2026</dd>
          </div>
        </dl>
      </header>

      <section className="section" style={{ marginTop: 24 }} aria-labelledby="cuaca">
        <div className="section-head">
          <div>
            <h2 id="cuaca">Cuaca, pasokan, dan harga</h2>
            <p>
              Model memakai cuaca dengan jeda satu hari. Grafik disusun pada sumbu
              waktu yang sama agar perubahan dapat dibandingkan.
            </p>
          </div>
        </div>
        <WeatherEvidence
          weather={weather.map((row) => ({
            date: row.date,
            rain: row.rain,
            temp: row.temp,
            humidity: row.humidity,
            wind: row.wind,
          }))}
          priceItems={[rawit, besar].map((commodity) => ({
            key: commodity.key,
            name: commodity.name,
            thresholds: commodity.thresholds,
            priceSeries: commodity.priceSeries.slice(-210),
          }))}
        />
      </section>

      <section className="section" aria-labelledby="korelasi">
        <div className="section-head">
          <div>
            <h2 id="korelasi">Korelasi perubahan harga dengan cuaca</h2>
            <p>
              Koefisien Pearson antara perubahan harga harian dan cuaca pada 1, 3,
              dan 7 hari sebelumnya.
            </p>
          </div>
        </div>
        <div className="grid-2">
          {[rawit, besar].map((commodity) => (
            <div className="panel" key={commodity.key}>
              <div className="panel-head">
                <div>
                  <h3>{commodity.name}</h3>
                  <p>Nilai r berkisar -1 sampai 1.</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="sr-only">
                    Korelasi perubahan harga {commodity.name} dengan cuaca
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Variabel</th>
                      <th scope="col">Lag 1</th>
                      <th scope="col">Lag 3</th>
                      <th scope="col">Lag 7</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VARIABLES.map((variable) => (
                      <tr key={variable}>
                        <td>{variable}</td>
                        {[1, 3, 7].map((lag) => {
                          const value = correlation(commodity, variable, lag);
                          return (
                            <td
                              key={lag}
                              className={Math.abs(value) >= 0.1 ? "em" : "muted"}
                            >
                              {value.toLocaleString("id-ID", {
                                minimumFractionDigits: 3,
                                maximumFractionDigits: 3,
                              })}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
        <p className="footnote">
          Seluruh nilai berada di bawah 0,1 pada kedua komoditas. Hubungan linear
          langsung antara cuaca harian dan perubahan harga sangat lemah. Pengaruh
          cuaca dapat bekerja melalui jeda yang lebih panjang atau melalui pasokan,
          dan tidak dapat disimpulkan dari tabel ini. Korelasi bukan sebab-akibat.
        </p>
      </section>

      <section className="section" aria-labelledby="hari-besar">
        <div className="section-head">
          <div>
            <h2 id="hari-besar">Periode hari besar dan lonjakan permintaan</h2>
            <p>
              Pola historis pada jendela 14 hari sebelum sampai 3 hari sesudah puncak
              Idulfitri dan Iduladha.
            </p>
          </div>
        </div>
        <HolidayExplorer
          items={[rawit, besar].map((commodity) => ({
            key: commodity.key,
            name: commodity.name,
            holidayAnalysis: commodity.holidayAnalysis,
          }))}
        />
      </section>

      <section className="section" aria-labelledby="bulanan">
        <div className="section-head">
          <div>
            <h2 id="bulanan">Harga bulanan 2026</h2>
            <p>
              Nilai terendah, rata-rata, dan tertinggi per bulan dari data harian
              model. Satuan rupiah per kilogram.
            </p>
          </div>
        </div>
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">
                Ringkasan harga bulanan kedua komoditas pada 2026
              </caption>
              <thead>
                <tr>
                  <th scope="col">Bulan</th>
                  <th scope="col">Rawit terendah</th>
                  <th scope="col">Rawit rata-rata</th>
                  <th scope="col">Rawit tertinggi</th>
                  <th scope="col">Besar terendah</th>
                  <th scope="col">Besar rata-rata</th>
                  <th scope="col">Besar tertinggi</th>
                </tr>
              </thead>
              <tbody>
                {months.map((month, index) => {
                  const other = besar.monthly2026[index];
                  return (
                    <tr key={month.month}>
                      <td className="em">
                        {new Intl.DateTimeFormat("id-ID", {
                          month: "long",
                          timeZone: "UTC",
                        }).format(new Date(`${month.month}-01T00:00:00Z`))}
                      </td>
                      <td>{formatRupiah(month.min)}</td>
                      <td>{formatRupiah(month.avg)}</td>
                      <td>{formatRupiah(month.max)}</td>
                      <td>{other ? formatRupiah(other.min) : "-"}</td>
                      <td>{other ? formatRupiah(other.avg) : "-"}</td>
                      <td>{other ? formatRupiah(other.max) : "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <p className="footnote">
          Data November 2026 berhenti pada tanggal 29, sehingga rata-rata bulan
          tersebut belum mencakup satu bulan penuh.
        </p>
      </section>

      <section className="section" aria-labelledby="kualitas">
        <div className="section-head">
          <div>
            <h2 id="kualitas">Kelengkapan data</h2>
            <p>Pemeriksaan sederhana sebelum data dipakai untuk pelatihan.</p>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <dl className="fact-list">
              <div className="fact">
                <dt>Baris harga</dt>
                <dd>
                  {data.meta.quality.priceRows.toLocaleString("id-ID")} hari, dari{" "}
                  {formatLongDate(data.meta.dataRange.start)} sampai{" "}
                  {formatLongDate(data.meta.dataRange.end)}.
                </dd>
              </div>
              <div className="fact">
                <dt>Baris cuaca</dt>
                <dd>
                  {data.meta.quality.weatherRows.toLocaleString("id-ID")} hari, sudah
                  sejajar dengan tanggal harga.
                </dd>
              </div>
              <div className="fact">
                <dt>Tanggal hilang</dt>
                <dd>
                  {data.meta.quality.missingPriceDates.length} tanggal harga dan{" "}
                  {data.meta.quality.missingWeatherDates.length} tanggal cuaca pada
                  rentang data.
                </dd>
              </div>
              <div className="fact">
                <dt>Data uji</dt>
                <dd>
                  {data.meta.quality.evaluationRows} hari, disimpan terpisah dari data
                  latih.
                </dd>
              </div>
              <div className="fact">
                <dt>Keterbatasan</dt>
                <dd>
                  Tidak ada data stok, pasokan antardaerah, atau harga per pasar.
                  Kelengkapan tanggal tidak menjamin kualitas pencatatan.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
