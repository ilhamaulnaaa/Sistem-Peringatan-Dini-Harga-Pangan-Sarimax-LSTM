import type { Metadata } from "next";
import Link from "next/link";
import { OverviewChart } from "@/components/overview-chart";
import { Sparkline } from "@/components/sparkline";
import {
  buildRecommendations,
  data,
  formatLongDate,
  formatPercent,
  formatRupiah,
  formatShortDate,
  statusInfo,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "Ringkasan peringatan dini",
  description:
    "Status harga cabai Kota Cilegon hari ini, proyeksi 30 hari, dan rekomendasi tindakan.",
};

function meterPosition(value: number, min: number, max: number) {
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

export default function HomePage() {
  const rawit = data.commodities.rawit;
  const besar = data.commodities.besar;
  const list = [rawit, besar];

  return (
    <main id="konten" className="page">
      <header className="page-head">
        <div>
          <h1>Harga cabai hari ini dan sinyal 30 hari ke depan</h1>
          <p className="page-lede">
            Pantau posisi harga cabai Kota Cilegon terhadap ambang waspada dan
            operasi pasar. Proyeksi harian disusun dari model hibrid SARIMAX-LSTM
            dengan variabel cuaca dan kalender hari besar.
          </p>
        </div>
        <dl className="page-meta">
          <div className="meta-item">
            <dt>Data harga terakhir</dt>
            <dd>{formatLongDate(data.meta.dataRange.end)}</dd>
          </div>
          <div className="meta-item">
            <dt>Horizon proyeksi</dt>
            <dd>30 hari, {formatShortDate(data.meta.forecastRange.start)} sampai {formatShortDate(data.meta.forecastRange.end)}</dd>
          </div>
          <div className="meta-item">
            <dt>Model</dt>
            <dd>SARIMAX-LSTM, 8 variabel eksogen</dd>
          </div>
        </dl>
      </header>

      <section className="section" style={{ marginTop: 24 }} aria-labelledby="status-hari-ini">
        <div className="board panel">
          <div className="board-head">
            <div>
              <h2 id="status-hari-ini">Status harga pasar</h2>
              <p>Harga acuan harian per kilogram dan posisinya terhadap ambang dinas.</p>
            </div>
            <span className="tag">Diperbarui {formatShortDate(rawit.current.date)}</span>
          </div>

          {list.map((commodity) => {
            const info = statusInfo(commodity.status);
            const min = Math.min(
              commodity.thresholds.waspada * 0.8,
              commodity.current.price * 0.9,
            );
            const max = Math.max(
              commodity.thresholds.operasiPasar * 1.15,
              commodity.current.price * 1.05,
              commodity.next.d30.hybrid * 1.05,
            );
            const waspadaPos = meterPosition(commodity.thresholds.waspada, min, max);
            const operasiPos = meterPosition(commodity.thresholds.operasiPasar, min, max);
            const currentPos = meterPosition(commodity.current.price, min, max);
            const recent = commodity.priceSeries.slice(-30).map((point) => point.price);
            const delta7 =
              commodity.changes.d7 == null
                ? null
                : formatPercent(commodity.changes.d7);
            const delta30 =
              commodity.changes.d30 == null
                ? null
                : formatPercent(commodity.changes.d30);

            return (
              <div className="board-row" key={commodity.key}>
                <div>
                  <div className="commodity-name">
                    <h3>{commodity.name}</h3>
                    <span className={`status status-${commodity.status}`}>
                      {info.label}
                    </span>
                  </div>
                  <div className="price-line">
                    <span className="price-value">
                      {formatRupiah(commodity.current.price)}
                    </span>
                    <span className="price-unit">/kg</span>
                  </div>
                  <p className="price-change">
                    {delta7 && (
                      <>
                        7 hari <strong className={commodity.changes.d7 && commodity.changes.d7 > 0 ? "delta-up" : "delta-down"}>{delta7}</strong>
                      </>
                    )}
                    {delta7 && delta30 && <span aria-hidden="true">, </span>}
                    {delta30 && (
                      <>
                        30 hari <strong className={commodity.changes.d30 && commodity.changes.d30 > 0 ? "delta-up" : "delta-down"}>{delta30}</strong>
                      </>
                    )}
                  </p>
                  <Sparkline
                    values={recent}
                    color={
                      commodity.status === "merah"
                        ? "var(--red)"
                        : commodity.status === "kuning"
                          ? "var(--amber)"
                          : "var(--green)"
                    }
                    label={`Pergerakan harga ${commodity.name} 30 hari terakhir`}
                  />
                </div>

                <div className="meter-block">
                  <div className="meter-caption">
                    <span>Posisi terhadap ambang</span>
                    <span>{info.note}</span>
                  </div>
                  <div
                    className="meter"
                    role="img"
                    aria-label={`Harga ${formatRupiah(commodity.current.price)} per kilogram, ambang waspada ${formatRupiah(commodity.thresholds.waspada)}, ambang operasi pasar ${formatRupiah(commodity.thresholds.operasiPasar)}`}
                  >
                    <span
                      className="meter-band hijau"
                      style={{ width: `${waspadaPos}%` }}
                    />
                    <span
                      className="meter-band kuning"
                      style={{ width: `${Math.max(0, operasiPos - waspadaPos)}%` }}
                    />
                    <span
                      className="meter-band merah"
                      style={{ width: `${Math.max(0, 100 - operasiPos)}%` }}
                    />
                    <span
                      className="meter-marker"
                      style={{ left: `${currentPos}%` }}
                    />
                  </div>
                  <div className="meter-scale" aria-hidden="true">
                    <span className="meter-tick" style={{ left: `${waspadaPos}%` }}>
                      {formatRupiah(commodity.thresholds.waspada, false)}
                      <span>waspada</span>
                    </span>
                    <span className="meter-tick" style={{ left: `${operasiPos}%` }}>
                      {formatRupiah(commodity.thresholds.operasiPasar, false)}
                      <span>operasi pasar</span>
                    </span>
                  </div>
                </div>

                <div className="horizon-group" aria-label={`Proyeksi ${commodity.name}`}>
                  {[
                    { label: "Besok", point: commodity.next.d1 },
                    { label: "7 hari", point: commodity.next.d7 },
                    { label: "30 hari", point: commodity.next.d30 },
                  ].map(({ label, point }) => {
                    const diff = point.hybrid - commodity.current.price;
                    return (
                      <div className="horizon" key={label}>
                        <div className="horizon-label">{label}</div>
                        <div className="horizon-value">{formatRupiah(point.hybrid)}</div>
                        <div className="horizon-delta">
                          {formatPercent((diff / commodity.current.price) * 100)} dari kini
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="board-note">
            <span>
              <strong>Rawit merah:</strong> {rawit.statusCounts.kuning} dari 30 hari
              proyeksi berstatus waspada. <strong>Merah besar:</strong>{" "}
              {besar.statusCounts.hijau} dari 30 hari berstatus normal.
            </span>
            <Link className="text-link" href="/prediksi">
              Uji ambang dan lihat tabel
            </Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="grafik-proyeksi">
        <div className="section-head">
          <div>
            <h2 id="grafik-proyeksi">Pergerakan harga dan proyeksi</h2>
            <p>
              Tujuh bulan terakhir ditambah 30 hari proyeksi. Garis proyeksi mulai
              tepat setelah data aktual terakhir.
            </p>
          </div>
          <Link className="text-link" href="/evaluasi">
            Lihat evaluasi model
          </Link>
        </div>
        <OverviewChart
          items={list.map((commodity) => ({
            key: commodity.key,
            name: commodity.name,
            current: commodity.current,
            priceSeries: commodity.priceSeries.slice(-210),
            forecast: commodity.forecast,
            thresholds: commodity.thresholds,
          }))}
          markers={data.holidayPeaks
            .filter((peak) => peak >= rawit.priceSeries.slice(-210)[0].date)
            .map((peak) => ({ date: peak }))}
        />
      </section>

      <section className="section" aria-labelledby="tindakan">
        <div className="section-head">
          <div>
            <h2 id="tindakan">Tindakan yang disarankan</h2>
            <p>
              Rekomendasi disusun dari status harga dan ambang yang ditetapkan. Sinyal
              ini perlu diverifikasi dengan kondisi pasar.
            </p>
          </div>
        </div>
        <div className="grid-2">
          {list.map((commodity) => (
            <div className="callout" key={commodity.key}>
              <div className="commodity-name">
                <h3>{commodity.name}</h3>
                <span className={`status status-${commodity.status}`}>
                  {statusInfo(commodity.status).label}
                </span>
              </div>
              <p>
                Harga acuan {formatRupiah(commodity.current.price)} per kg. Ambang
                waspada {formatRupiah(commodity.thresholds.waspada)}, ambang operasi
                pasar {formatRupiah(commodity.thresholds.operasiPasar)}.
              </p>
              <div className="mini-bars" aria-label="Sebaran status 30 hari proyeksi">
                {(
                  [
                    ["hijau", "Normal", commodity.statusCounts.hijau],
                    ["kuning", "Waspada", commodity.statusCounts.kuning],
                    ["merah", "Siaga", commodity.statusCounts.merah],
                  ] as const
                ).map(([tone, label, count]) => (
                  <div className="mini-bar-row" key={tone}>
                    <span>{label}</span>
                    <span className="mini-bar-track">
                      <span
                        className={`mini-bar-fill ${tone}`}
                        style={{ width: `${(count / 30) * 100}%`, display: "block" }}
                      />
                    </span>
                    <span className="mini-bar-value">{count} hari</span>
                  </div>
                ))}
              </div>
              <hr className="rule" />
              <div className="recommendations">
                {buildRecommendations(commodity).map((item) => (
                  <div className="recommendation" key={item.title}>
                    <span className="recommendation-mark" aria-hidden="true" />
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="kinerja">
        <div className="section-head">
          <div>
            <h2 id="kinerja">Kinerja model pada data uji</h2>
            <p>
              358 hari pengujian kronologis, {formatLongDate(rawit.evaluation.start)}{" "}
              sampai {formatLongDate(rawit.evaluation.end)}. Data latih tidak diacak.
            </p>
          </div>
          <Link className="text-link" href="/evaluasi">
            Buka evaluasi lengkap
          </Link>
        </div>
        <div className="panel">
          <div className="metric-strip">
            <div className="metric">
              <div className="metric-label">MAPE hibrid, rawit merah</div>
              <div className="metric-value">{rawit.evaluation.metrics.hybrid.mape.toLocaleString("id-ID", { minimumFractionDigits: 2 })}%</div>
              <div className="metric-foot">MAE {formatRupiah(rawit.evaluation.metrics.hybrid.mae)}</div>
            </div>
            <div className="metric">
              <div className="metric-label">MAPE hibrid, merah besar</div>
              <div className="metric-value">{besar.evaluation.metrics.hybrid.mape.toLocaleString("id-ID", { minimumFractionDigits: 2 })}%</div>
              <div className="metric-foot">MAE {formatRupiah(besar.evaluation.metrics.hybrid.mae)}</div>
            </div>
            <div className="metric">
              <div className="metric-label">Koefisien determinasi R²</div>
              <div className="metric-value">{rawit.evaluation.metrics.hybrid.r2.toLocaleString("id-ID", { minimumFractionDigits: 4 })}</div>
              <div className="metric-foot">Rawit merah, data uji</div>
            </div>
            <div className="metric">
              <div className="metric-label">Panjang data harga</div>
              <div className="metric-value">{data.meta.dataRange.days.toLocaleString("id-ID")} hari</div>
              <div className="metric-foot">{formatLongDate(data.meta.dataRange.start)} sampai {formatLongDate(data.meta.dataRange.end)}</div>
            </div>
          </div>
          <div className="panel-body">
            <p className="note">
              <strong>Catatan jujur:</strong> pada periode uji ini, SARIMAX tunggal
              sedikit lebih rendah error dibanding hibrid. MAPE SARIMAX{" "}
              {rawit.evaluation.metrics.sarimax.mape.toLocaleString("id-ID", { minimumFractionDigits: 2 })}%
              untuk rawit dan{" "}
              {besar.evaluation.metrics.sarimax.mape.toLocaleString("id-ID", { minimumFractionDigits: 2 })}%
              untuk besar. Koreksi residual LSTM belum menurunkan error agregat.
              Angka ini ditampilkan apa adanya, bukan hasil benchmark dari studi lain.
            </p>
          </div>
        </div>
      </section>

      <p className="footnote">
        Sumber harga: PIHPS Nasional (Bank Indonesia), diolah pada berkas model. Data cuaca:
        Open-Meteo melalui berkas model. Hari besar: kalender Idulfitri dan Iduladha 2022-2026.
        Harga adalah rata-rata pasar tradisional Kota Cilegon, bukan harga per pasar.
      </p>
    </main>
  );
}
