"use client";

import { useState } from "react";
import { TimeSeriesChart } from "@/components/time-series-chart";
import {
  formatRupiah,
  type Thresholds,
} from "@/lib/format";

type MetricKey = "rain" | "temp" | "humidity" | "wind";

interface WeatherRow {
  date: string;
  rain: number;
  temp: number;
  humidity: number;
  wind: number;
}

interface PriceItem {
  key: "rawit" | "besar";
  name: string;
  thresholds: Thresholds;
  priceSeries: { date: string; price: number }[];
}

const METRICS: Record<
  MetricKey,
  {
    label: string;
    color: string;
    bar: boolean;
    format: "number" | "percent";
    unit: string;
    note: string;
  }
> = {
  rain: {
    label: "Curah hujan",
    color: "var(--green)",
    bar: true,
    format: "number",
    unit: "milimeter per hari",
    note: "Batang menunjukkan curah hujan harian. Kekeringan panjang dapat menekan panen.",
  },
  temp: {
    label: "Suhu rata-rata",
    color: "var(--chili)",
    bar: false,
    format: "number",
    unit: "derajat Celsius",
    note: "Suhu rata-rata harian. El Niño yang kuat berkaitan dengan tekanan produksi.",
  },
  humidity: {
    label: "Kelembapan",
    color: "var(--green)",
    bar: false,
    format: "percent",
    unit: "persen",
    note: "Kelembapan relatif rata-rata harian.",
  },
  wind: {
    label: "Kecepatan angin",
    color: "var(--muted)",
    bar: false,
    format: "number",
    unit: "kilometer per jam",
    note: "Kecepatan angin maksimum harian.",
  },
};

export function WeatherEvidence({
  weather,
  priceItems,
}: {
  weather: WeatherRow[];
  priceItems: PriceItem[];
}) {
  const [metric, setMetric] = useState<MetricKey>("rain");
  const [activeKey, setActiveKey] = useState<PriceItem["key"]>(priceItems[0].key);
  const config = METRICS[metric];
  const item = priceItems.find((entry) => entry.key === activeKey) ?? priceItems[0];

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Cuaca dan harga, 210 hari terakhir</h2>
          <p>
            Cuaca dipakai model dengan jeda satu hari. Grafik ini membantu membaca
            konteks, bukan membuktikan hubungan sebab-akibat.
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Pilih variabel cuaca">
          {(Object.keys(METRICS) as MetricKey[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={metric === key}
              onClick={() => setMetric(key)}
            >
              {METRICS[key].label}
            </button>
          ))}
        </div>
      </div>
      <TimeSeriesChart
        series={[
          {
            label: config.label,
            color: config.color,
            points: weather.map((row) => ({ date: row.date, value: row[metric] })),
            bar: config.bar,
            width: 1.8,
          },
        ]}
        format={config.format}
        height={240}
        includeZero={config.bar}
        ariaLabel={`Grafik ${config.label} Kota Cilegon selama 210 hari terakhir`}
        footnote={`Satuan: ${config.unit}. ${config.note}`}
      />
      <div className="panel-head" style={{ borderTop: "1px solid var(--line)" }}>
        <div>
          <h3>Harga {item.name.toLowerCase()}</h3>
          <p>Harga aktual harian pada rentang waktu yang sama.</p>
        </div>
        <div className="segmented" role="group" aria-label="Pilih komoditas untuk grafik harga">
          {priceItems.map((entry) => (
            <button
              key={entry.key}
              type="button"
              aria-pressed={entry.key === activeKey}
              onClick={() => setActiveKey(entry.key)}
            >
              {entry.name}
            </button>
          ))}
        </div>
      </div>
      <TimeSeriesChart
        series={[
          {
            label: `Harga ${item.name.toLowerCase()}`,
            color: "var(--green)",
            points: item.priceSeries.map((row) => ({
              date: row.date,
              value: row.price,
            })),
            fill: true,
            width: 2.2,
          },
        ]}
        thresholds={[
          {
            value: item.thresholds.waspada,
            label: `Waspada ${formatRupiah(item.thresholds.waspada)}`,
            tone: "amber",
          },
          {
            value: item.thresholds.operasiPasar,
            label: `Operasi pasar ${formatRupiah(item.thresholds.operasiPasar)}`,
            tone: "red",
          },
        ]}
        format="rupiah"
        height={240}
        ariaLabel={`Grafik harga ${item.name} selama 210 hari terakhir`}
        footnote="Sumbu tegak dalam rupiah per kilogram."
      />
    </div>
  );
}
