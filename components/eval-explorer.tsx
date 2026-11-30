"use client";

import { useMemo, useState } from "react";
import { TimeSeriesChart } from "@/components/time-series-chart";
import {
  formatLongDate,
  formatMonthYear,
  formatRupiah,
  type Thresholds,
} from "@/lib/format";
import type { EvaluationPoint, Metrics } from "@/lib/data";

interface EvalItem {
  key: "rawit" | "besar";
  name: string;
  slug: string;
  thresholds: Thresholds;
  evaluation: {
    start: string;
    end: string;
    n: number;
    series: EvaluationPoint[];
    metrics: { hybrid: Metrics; sarimax: Metrics };
    errorByMonth: { month: string; mae: number }[];
  };
}

type RangeKey = "30" | "90" | "all";

const RANGE_LABEL: Record<RangeKey, string> = {
  "30": "30 hari",
  "90": "90 hari",
  all: "Semua data uji",
};

function pct(value: number, digits = 2) {
  return `${value.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

function metricRows(metrics: Metrics) {
  return [
    { label: "MAE", value: formatRupiah(metrics.mae) },
    { label: "RMSE", value: formatRupiah(metrics.rmse) },
    { label: "MAPE", value: pct(metrics.mape) },
    { label: "R²", value: metrics.r2.toLocaleString("id-ID", { minimumFractionDigits: 4 }) },
  ];
}

const METRIC_LABELS: Record<string, string> = {
  mae: "MAE",
  rmse: "RMSE",
  mape: "MAPE",
  r2: "R²",
};

function better(
  hybrid: number,
  sarimax: number,
  direction: "lower" | "higher",
) {
  if (hybrid === sarimax) return "sama";
  if (direction === "lower") return hybrid < sarimax ? "hybrid" : "sarimax";
  return hybrid > sarimax ? "hybrid" : "sarimax";
}

export function EvalExplorer({ items }: { items: EvalItem[] }) {
  const [activeKey, setActiveKey] = useState<EvalItem["key"]>(items[0].key);
  const [range, setRange] = useState<RangeKey>("90");
  const active = items.find((item) => item.key === activeKey) ?? items[0];

  const series = useMemo(() => {
    const rows =
      range === "all" ? active.evaluation.series : active.evaluation.series.slice(-Number(range));
    return rows;
  }, [active, range]);

  const anchors = series.map((row) => ({
    date: row.date,
    actual: row.actual,
    hybrid: row.hybrid,
    sarimax: row.sarimax,
    error: row.actual - row.hybrid,
  }));

  const monthlyMax = Math.max(...active.evaluation.errorByMonth.map((row) => row.mae), 1);
  const avgCorrection =
    active.evaluation.series.reduce((sum, row) => sum + row.lstm, 0) /
    active.evaluation.series.length;

  const hybrid = active.evaluation.metrics.hybrid;
  const sarimax = active.evaluation.metrics.sarimax;
  const winners = {
    mae: better(hybrid.mae, sarimax.mae, "lower"),
    rmse: better(hybrid.rmse, sarimax.rmse, "lower"),
    mape: better(hybrid.mape, sarimax.mape, "lower"),
    r2: better(hybrid.r2, sarimax.r2, "higher"),
  };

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
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <span className="control-label">Rentang grafik</span>
          <div className="segmented" role="group" aria-label="Rentang grafik evaluasi">
            {(Object.keys(RANGE_LABEL) as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={range === key}
                onClick={() => setRange(key)}
              >
                {RANGE_LABEL[key]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="metric-pair" style={{ marginTop: 16 }}>
        <div className="metric-card">
          <h3>
            Hibrid SARIMAX-LSTM
            <span className="tag tag-accent">Model dashboard</span>
          </h3>
          <div className="metric-big">{pct(hybrid.mape)}</div>
          <p className="hint">MAPE pada {active.evaluation.n} hari uji</p>
          <dl className="metric-grid">
            {metricRows(hybrid).map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="metric-card">
          <h3>
            SARIMAX tunggal
            <span className="tag">Pembanding</span>
          </h3>
          <div className="metric-big">{pct(sarimax.mape)}</div>
          <p className="hint">Tanpa koreksi residual LSTM</p>
          <dl className="metric-grid">
            {metricRows(sarimax).map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <p className="note" style={{ marginTop: 16 }}>
        <strong>Hasil pada data uji:</strong> SARIMAX unggul tipis pada{" "}
        {Object.entries(winners)
          .filter(([, value]) => value === "sarimax")
          .map(([key]) => METRIC_LABELS[key] ?? key)
          .join(", ") || "tidak ada metrik"}
        . Rata-rata koreksi residual LSTM {formatRupiah(avgCorrection)} per hari,
        sehingga pengaruhnya kecil terhadap harga akhir. Dashboard tetap menampilkan
        kedua komponen agar selisihnya dapat diperiksa.
      </p>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <div>
            <h2>Harga aktual dan hasil prediksi</h2>
            <p>
              {active.name}, {formatLongDate(active.evaluation.start)} sampai{" "}
              {formatLongDate(active.evaluation.end)}. Menampilkan {series.length} hari
              terakhir dari rentang yang dipilih.
            </p>
          </div>
          <a
            className="btn btn-ghost btn-small"
            href={`/data/hasil_prediksi_${active.slug}.csv`}
            download
          >
            Unduh CSV uji
          </a>
        </div>
        <TimeSeriesChart
          series={[
            {
              label: "Harga aktual",
              color: "var(--ink)",
              points: anchors.map((row) => ({ date: row.date, value: row.actual })),
              width: 2.2,
            },
            {
              label: "Prediksi hibrid",
              color: "var(--chili)",
              points: anchors.map((row) => ({ date: row.date, value: row.hybrid })),
              width: 2,
            },
            {
              label: "Prediksi SARIMAX",
              color: "var(--muted)",
              points: anchors.map((row) => ({ date: row.date, value: row.sarimax })),
              dashed: true,
              width: 1.4,
            },
          ]}
          thresholds={[
            {
              value: active.thresholds.waspada,
              label: `Waspada ${formatRupiah(active.thresholds.waspada)}`,
              tone: "amber",
            },
            {
              value: active.thresholds.operasiPasar,
              label: `Operasi pasar ${formatRupiah(active.thresholds.operasiPasar)}`,
              tone: "red",
            },
          ]}
          format="rupiah"
          height={380}
          ariaLabel={`Grafik harga aktual dan prediksi ${active.name} pada data uji`}
          footnote="Garis tipis putus-putus memperlihatkan prediksi SARIMAX tunggal."
        />
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>Selisih aktual dan hibrid</h3>
              <p>Nilai positif berarti prediksi lebih rendah dari aktual.</p>
            </div>
          </div>
          <TimeSeriesChart
            series={[
              {
                label: "Aktual dikurangi hibrid",
                color: "var(--chili)",
                points: anchors.map((row) => ({ date: row.date, value: row.error })),
                width: 1.8,
              },
            ]}
            format="rupiah"
            height={280}
            includeZero
            zeroLine
            ariaLabel="Selisih harga aktual dan prediksi hibrid"
          />
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>MAE hibrid per bulan</h3>
              <p>Bulan dengan error rata-rata terbesar perlu diperiksa.</p>
            </div>
          </div>
          <div className="panel-body">
            <div className="mini-bars">
              {active.evaluation.errorByMonth.map((row) => (
                <div className="mini-bar-row" key={row.month}>
                  <span>{formatMonthYear(`${row.month}-01`)}</span>
                  <span className="mini-bar-track">
                    <span
                      className="mini-bar-fill"
                      style={{ width: `${(row.mae / monthlyMax) * 100}%`, display: "block" }}
                    />
                  </span>
                  <span className="mini-bar-value">{formatRupiah(row.mae, false)}</span>
                </div>
              ))}
            </div>
            <p className="hint" style={{ marginTop: 14 }}>
              MAE adalah rata-rata selisih absolut dalam rupiah per kilogram. Semakin
              kecil, semakin dekat prediksi dengan harga aktual.
            </p>
          </div>
        </div>
      </div>

      <section className="section" aria-labelledby="perbandingan-metrik">
        <div className="section-head">
          <div>
            <h2 id="perbandingan-metrik">Perbandingan metrik semua komoditas</h2>
            <p>
              Metrik dihitung dari 358 hari uji kronologis yang sama untuk kedua model.
            </p>
          </div>
        </div>
        <div className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">
                Perbandingan metrik evaluasi model untuk kedua komoditas
              </caption>
              <thead>
                <tr>
                  <th scope="col">Komoditas</th>
                  <th scope="col">Model</th>
                  <th scope="col">MAE</th>
                  <th scope="col">RMSE</th>
                  <th scope="col">MAPE</th>
                  <th scope="col">R²</th>
                </tr>
              </thead>
              <tbody>
                {items.flatMap((item) => [
                  { item, label: "Hibrid", metrics: item.evaluation.metrics.hybrid },
                  { item, label: "SARIMAX", metrics: item.evaluation.metrics.sarimax },
                ]).map(({ item, label, metrics }, index) => (
                  <tr key={`${item.key}-${label}`}>
                    {index % 2 === 0 && (
                      <td className="em" rowSpan={2}>
                        {item.name}
                      </td>
                    )}
                    <td>{label}</td>
                    <td>{formatRupiah(metrics.mae)}</td>
                    <td>{formatRupiah(metrics.rmse)}</td>
                    <td>{pct(metrics.mape)}</td>
                    <td>{metrics.r2.toLocaleString("id-ID", { minimumFractionDigits: 4 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="footnote">
          MAE dan RMSE dalam rupiah per kilogram. MAPE dalam persen. R² mendekati 1
          berarti model menjelaskan sebagian besar variasi harga. Data uji tidak
          dipakai saat pelatihan model.
        </p>
      </section>

      <section className="section" aria-labelledby="catatan-evaluasi">
        <div className="section-head">
          <div>
            <h2 id="catatan-evaluasi">Cara membaca hasil ini</h2>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <ul className="prose-block" style={{ maxWidth: "none" }}>
              <li>
                Kedua model dievaluasi pada urutan tanggal yang sama. Prediksi dibuat
                satu langkah ke depan dengan pembaruan state SARIMAX setiap hari.
              </li>
              <li>
                Selisih kecil antara hibrid dan SARIMAX bukan kegagalan data. Model
                tetap dipakai karena arsitektur hibrid menjadi objek studi, sementara
                hasil sebenarnya ditampilkan tanpa dibulatkan ke arah yang lebih baik.
              </li>
              <li>
                Error cenderung membesar pada bulan dengan lonjakan harga tajam.
                Periksa grafik MAE bulanan sebelum memakai proyeksi pada periode hari
                besar.
              </li>
              <li>
                Evaluasi ini bukan jaminan performa di masa depan. Harga cabai dapat
                dipengaruhi kejadian yang tidak ada dalam data historis.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
