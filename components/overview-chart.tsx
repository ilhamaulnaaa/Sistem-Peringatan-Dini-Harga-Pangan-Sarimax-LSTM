"use client";

import { useState } from "react";
import Link from "next/link";
import { TimeSeriesChart, type ChartMarker } from "@/components/time-series-chart";
import {
  formatLongDate,
  formatRupiah,
  type Thresholds,
} from "@/lib/format";

interface PriceRow {
  date: string;
  price: number;
}

interface ForecastRow {
  date: string;
  hybrid: number;
  sarimax: number;
}

interface OverviewItem {
  key: "rawit" | "besar";
  name: string;
  current: { date: string; price: number };
  priceSeries: PriceRow[];
  forecast: ForecastRow[];
  thresholds: Thresholds;
}

export function OverviewChart({
  items,
  markers,
}: {
  items: OverviewItem[];
  markers: ChartMarker[];
}) {
  const [activeKey, setActiveKey] = useState<"rawit" | "besar">(items[0].key);
  const item = items.find((entry) => entry.key === activeKey) ?? items[0];
  const lastActual = item.priceSeries[item.priceSeries.length - 1];

  const anchor = { date: lastActual.date, value: lastActual.price };
  const series = [
    {
      label: "Harga aktual",
      color: "var(--green)",
      points: item.priceSeries.map((point) => ({
        date: point.date,
        value: point.price,
      })),
      fill: true,
      width: 2.2,
    },
    {
      label: "Proyeksi hibrid",
      color: "var(--chili)",
      points: [anchor, ...item.forecast.map((point) => ({ date: point.date, value: point.hybrid }))],
      width: 2.2,
    },
    {
      label: "Komponen SARIMAX",
      color: "var(--muted)",
      points: [anchor, ...item.forecast.map((point) => ({ date: point.date, value: point.sarimax }))],
      dashed: true,
      width: 1.4,
    },
  ];

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Harga aktual dan proyeksi 30 hari</h2>
          <p>
            {item.name}. Garis putus-putus adalah komponen linear SARIMAX tanpa koreksi LSTM.
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Pilih komoditas">
          {items.map((entry) => (
            <button
              key={entry.key}
              type="button"
              aria-pressed={entry.key === activeKey}
              onClick={() => setActiveKey(entry.key)}
            >
              {entry.name === "Cabai Rawit Merah" ? "Rawit merah" : "Merah besar"}
            </button>
          ))}
        </div>
      </div>
      <TimeSeriesChart
        series={series}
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
        markers={markers}
        format="rupiah"
        height={360}
        ariaLabel={`Grafik harga ${item.name} sejak ${formatLongDate(
          item.priceSeries[0].date,
        )} sampai proyeksi ${formatLongDate(item.forecast[item.forecast.length - 1].date)}`}
        footnote="Sumbu tegak dalam rupiah per kilogram."
      />
      <div className="board-note">
        <span>
          Proyeksi dimulai {formatLongDate(item.forecast[0].date)} dan berakhir{" "}
          {formatLongDate(item.forecast[item.forecast.length - 1].date)}.
        </span>
        <Link className="text-link" href="/prediksi">
          Buka tabel proyeksi
        </Link>
      </div>
    </div>
  );
}
