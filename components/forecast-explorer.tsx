"use client";

import { useState } from "react";
import { TimeSeriesChart } from "@/components/time-series-chart";
import {
  formatLongDate,
  formatPercent,
  formatRupiah,
  formatShortDate,
  statusFromPrice,
  statusInfo,
  type StatusTone,
  type Thresholds,
} from "@/lib/format";

interface ForecastRow {
  date: string;
  horizon: number;
  sarimax: number;
  lstm: number;
  hybrid: number;
}

interface PriceRow {
  date: string;
  price: number;
}

interface ForecastItem {
  key: "rawit" | "besar";
  name: string;
  shortName: string;
  slug: string;
  current: { date: string; price: number };
  thresholds: Thresholds;
  priceSeries: PriceRow[];
  forecast: ForecastRow[];
}

function countStatus(rows: ForecastRow[], thresholds: Thresholds) {
  const counts: Record<StatusTone, number> = { hijau: 0, kuning: 0, merah: 0 };
  for (const row of rows) {
    counts[statusFromPrice(row.hybrid, thresholds)] += 1;
  }
  return counts;
}

export function ForecastExplorer({ items }: { items: ForecastItem[] }) {
  const [activeKey, setActiveKey] = useState<ForecastItem["key"]>(items[0].key);
  const active = items.find((item) => item.key === activeKey) ?? items[0];

  const [settings, setSettings] = useState<Record<ForecastItem["key"], Thresholds>>(
    () =>
      Object.fromEntries(
        items.map((item) => [item.key, { ...item.thresholds }]),
      ) as Record<ForecastItem["key"], Thresholds>,
  );
  const limits = settings[active.key];
  const official = active.thresholds;

  const lastActual = active.priceSeries[active.priceSeries.length - 1];
  const anchor = { date: lastActual.date, value: lastActual.price };
  const counts = countStatus(active.forecast, limits);
  const crossing =
    active.forecast.find((row) => row.hybrid >= limits.operasiPasar) ?? null;
  const list7 = active.forecast.find((row) => row.horizon === 7);
  const list30 = active.forecast.find((row) => row.horizon === 30);

  const updateLimit = (key: keyof Thresholds, value: number) => {
    setSettings((previous) => {
      const current = { ...previous[active.key] };
      if (key === "waspada") {
        current.waspada = Math.min(value, current.operasiPasar - 500);
      } else {
        current.operasiPasar = Math.max(value, current.waspada + 500);
      }
      return { ...previous, [active.key]: current };
    });
  };

  const resetLimits = () => {
    setSettings((previous) => ({
      ...previous,
      [active.key]: { ...official },
    }));
  };

  const rangeMin = Math.round((official.waspada * 0.7) / 500) * 500;
  const rangeMax = Math.round((official.operasiPasar * 1.3) / 500) * 500;

  return (
    <>
      <div className="control-row" style={{ marginTop: 20 }}>
        <div className="segmented" role="group" aria-label="Pilih komoditas">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.key === activeKey}
              onClick={() => setActiveKey(item.key)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <a
            className="btn btn-ghost btn-small"
            href={`/data/proyeksi_30hari_${active.slug}.csv`}
            download
          >
            Unduh proyeksi CSV
          </a>
          <a
            className="btn btn-ghost btn-small"
            href={`/data/hasil_prediksi_${active.slug}.csv`}
            download
          >
            Unduh hasil uji
          </a>
        </div>
      </div>

      <div className="layout-main-aside" style={{ marginTop: 16 }}>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Proyeksi {active.name.toLowerCase()}</h2>
              <p>
                90 hari aktual terakhir dan 30 hari proyeksi. Ambang pada grafik
                mengikuti simulasi di samping.
              </p>
            </div>
            <span className="tag">
              {formatShortDate(active.forecast[0].date)} sampai{" "}
              {formatShortDate(active.forecast[active.forecast.length - 1].date)}
            </span>
          </div>
          <TimeSeriesChart
            series={[
              {
                label: "Harga aktual",
                color: "var(--green)",
                points: active.priceSeries.map((row) => ({
                  date: row.date,
                  value: row.price,
                })),
                fill: true,
                width: 2.2,
              },
              {
                label: "Proyeksi hibrid",
                color: "var(--chili)",
                points: [
                  anchor,
                  ...active.forecast.map((row) => ({
                    date: row.date,
                    value: row.hybrid,
                  })),
                ],
                width: 2.2,
              },
              {
                label: "Komponen SARIMAX",
                color: "var(--muted)",
                points: [
                  anchor,
                  ...active.forecast.map((row) => ({
                    date: row.date,
                    value: row.sarimax,
                  })),
                ],
                dashed: true,
                width: 1.4,
              },
            ]}
            thresholds={[
              {
                value: limits.waspada,
                label: `Waspada ${formatRupiah(limits.waspada)}`,
                tone: "amber",
              },
              {
                value: limits.operasiPasar,
                label: `Operasi pasar ${formatRupiah(limits.operasiPasar)}`,
                tone: "red",
              },
            ]}
            format="rupiah"
            height={380}
            ariaLabel={`Proyeksi harga ${active.name} selama 30 hari dengan ambang simulasi waspada ${formatRupiah(
              limits.waspada,
            )} dan operasi pasar ${formatRupiah(limits.operasiPasar)}`}
            footnote="Garis putus-putus tipis adalah komponen SARIMAX sebelum koreksi residual LSTM."
          />
        </div>

        <aside className="panel" aria-labelledby="simulasi-ambang">
          <div className="panel-head">
            <div>
              <h3 id="simulasi-ambang">Simulasi ambang</h3>
              <p>Ubah ambang untuk melihat perubahan status proyeksi.</p>
            </div>
          </div>
          <div className="panel-body">
            <div className="slider-group">
              <div className="slider-field">
                <div className="slider-head">
                  <label htmlFor="ambang-waspada">Ambang waspada</label>
                  <output htmlFor="ambang-waspada">
                    {formatRupiah(limits.waspada)}
                  </output>
                </div>
                <input
                  id="ambang-waspada"
                  type="range"
                  min={rangeMin}
                  max={rangeMax}
                  step={500}
                  value={limits.waspada}
                  onChange={(event) =>
                    updateLimit("waspada", Number(event.target.value))
                  }
                />
                <p className="hint">Ambang resmi {formatRupiah(official.waspada)} per kg.</p>
              </div>

              <div className="slider-field">
                <div className="slider-head">
                  <label htmlFor="ambang-operasi">Ambang operasi pasar</label>
                  <output htmlFor="ambang-operasi">
                    {formatRupiah(limits.operasiPasar)}
                  </output>
                </div>
                <input
                  id="ambang-operasi"
                  type="range"
                  min={rangeMin}
                  max={rangeMax}
                  step={500}
                  value={limits.operasiPasar}
                  onChange={(event) =>
                    updateLimit("operasiPasar", Number(event.target.value))
                  }
                />
                <p className="hint">Ambang resmi {formatRupiah(official.operasiPasar)} per kg.</p>
              </div>
            </div>

            <div className="mini-bars" style={{ marginTop: 18 }}>
              {(
                [
                  ["hijau", "Normal", counts.hijau],
                  ["kuning", "Waspada", counts.kuning],
                  ["merah", "Siaga", counts.merah],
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

            <div className="status-summary" style={{ marginTop: 18 }}>
              {[
                { label: "Besok", row: active.forecast[0] },
                { label: "7 hari", row: list7 },
                { label: "30 hari", row: list30 },
              ].map(({ label, row }) =>
                row ? (
                  <div key={label}>
                    <span className="horizon-label">{label}</span>
                    <div className="horizon-value">{formatRupiah(row.hybrid)}</div>
                    <span
                      className={`status status-${statusFromPrice(row.hybrid, limits)}`}
                    >
                      {statusInfo(statusFromPrice(row.hybrid, limits)).label}
                    </span>
                  </div>
                ) : null,
              )}
            </div>

            <p className="note" style={{ marginTop: 16 }}>
              <strong>Hari pertama mencapai ambang operasi pasar:</strong>{" "}
              {crossing
                ? `${formatLongDate(crossing.date)} (hari ke-${crossing.horizon})`
                : "tidak ada dalam 30 hari proyeksi."}
            </p>

            <button
              type="button"
              className="btn btn-ghost btn-small"
              style={{ marginTop: 14, width: "100%" }}
              onClick={resetLimits}
            >
              Kembalikan ambang resmi
            </button>

            <p className="hint" style={{ marginTop: 12 }}>
              Simulasi ini tidak mengubah ambang resmi dinas. Unduhan CSV memakai
              hasil model apa adanya.
            </p>
          </div>
        </aside>
      </div>

      <section className="section" aria-labelledby="tabel-proyeksi">
        <div className="section-head">
          <div>
            <h2 id="tabel-proyeksi">Tabel proyeksi 30 hari</h2>
            <p>
              Selisih dihitung dari harga aktual terakhir {formatRupiah(active.current.price)}
              {" "}pada {formatLongDate(active.current.date)}. Status mengikuti ambang
              simulasi saat ini.
            </p>
          </div>
        </div>
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">
                Proyeksi harga {active.name} untuk 30 hari ke depan
              </caption>
              <thead>
                <tr>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Hari</th>
                  <th scope="col">Hibrid</th>
                  <th scope="col" className="optional-col">SARIMAX</th>
                  <th scope="col" className="optional-col">Koreksi LSTM</th>
                  <th scope="col">Selisih</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {active.forecast.map((row) => {
                  const status = statusFromPrice(row.hybrid, limits);
                  const diff = row.hybrid - active.current.price;
                  return (
                    <tr
                      key={row.date}
                      className={crossing?.date === row.date ? "row-alert" : undefined}
                    >
                      <td>{formatLongDate(row.date)}</td>
                      <td className="muted">{row.horizon}</td>
                      <td className="em">{formatRupiah(row.hybrid)}</td>
                      <td className="optional-col">{formatRupiah(row.sarimax)}</td>
                      <td className="muted optional-col">{formatRupiah(row.lstm)}</td>
                      <td className={diff > 0 ? "delta-up" : "delta-down"}>
                        {formatPercent((diff / active.current.price) * 100)}
                      </td>
                      <td>
                        <span className={`status status-${status}`}>
                          {statusInfo(status).label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <p className="footnote">
          Harga dalam rupiah per kilogram. Koreksi LSTM adalah komponen non-linear
          yang ditambahkan ke prediksi SARIMAX. Baris merah menandai hari pertama
          proyeksi menyentuh ambang operasi pasar pada simulasi aktif.
        </p>
      </section>
    </>
  );
}
