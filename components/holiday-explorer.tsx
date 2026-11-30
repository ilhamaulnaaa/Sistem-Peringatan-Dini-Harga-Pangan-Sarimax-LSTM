"use client";

import { useState } from "react";
import {
  formatLongDate,
  formatPercent,
  formatRupiah,
} from "@/lib/format";

interface HolidayItem {
  key: "rawit" | "besar";
  name: string;
  holidayAnalysis: {
    peak: string;
    avgWindow: number;
    avgBefore: number;
    peakPrice: number;
    deltaPct: number;
  }[];
}

export function HolidayExplorer({ items }: { items: HolidayItem[] }) {
  const [activeKey, setActiveKey] = useState<HolidayItem["key"]>(items[0].key);
  const active = items.find((item) => item.key === activeKey) ?? items[0];
  const maxAbs = Math.max(
    ...active.holidayAnalysis.map((row) => Math.abs(row.deltaPct)),
    1,
  );
  const up = active.holidayAnalysis.filter((row) => row.deltaPct > 0).length;

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Harga pada periode hari besar</h2>
          <p>
            Rata-rata 14 hari sebelum sampai 3 hari sesudah puncak hari besar,
            dibandingkan 30 hari sebelumnya.
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Pilih komoditas untuk analisis hari besar">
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
      </div>
      <div className="panel-body" style={{ paddingBottom: 10 }}>
        <p className="note">
          <strong>{up} dari {active.holidayAnalysis.length} periode</strong> menunjukkan
          rata-rata harga di jendela hari besar lebih tinggi daripada 30 hari
          sebelumnya. Pola ini tidak selalu berulang dan tidak menunjukkan sebab-akibat.
        </p>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <caption className="sr-only">
            Rata-rata harga {active.name} pada jendela hari besar 2022 sampai 2026
          </caption>
          <thead>
            <tr>
              <th scope="col">Puncak hari besar</th>
              <th scope="col">Rata-rata jendela</th>
              <th scope="col">30 hari sebelum</th>
              <th scope="col">Perubahan</th>
              <th scope="col">Harga tertinggi</th>
            </tr>
          </thead>
          <tbody>
            {active.holidayAnalysis.map((row) => {
              const width = (Math.abs(row.deltaPct) / maxAbs) * 50;
              return (
                <tr key={row.peak}>
                  <td>{formatLongDate(row.peak)}</td>
                  <td className="em">{formatRupiah(row.avgWindow)}</td>
                  <td>{formatRupiah(row.avgBefore)}</td>
                  <td style={{ minWidth: 160 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span
                        className="delta-track"
                        style={{ flex: 1 }}
                        aria-hidden="true"
                      >
                        <span
                          className={`delta-fill${row.deltaPct < 0 ? " turun" : ""}`}
                          style={{
                            width: `${width}%`,
                            left: row.deltaPct < 0 ? `${50 - width}%` : "50%",
                          }}
                        />
                      </span>
                      <span
                        className={row.deltaPct > 0 ? "delta-up" : "delta-down"}
                        style={{ minWidth: 56, textAlign: "right" }}
                      >
                        {formatPercent(row.deltaPct)}
                      </span>
                    </div>
                  </td>
                  <td>{formatRupiah(row.peakPrice)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="chart-foot">
        <span>
          Jendela tetap H-14 sampai H+3. Puncak hari besar: Idulfitri dan Iduladha
          2022 sampai 2026.
        </span>
        <span>Merah: rata-rata naik. Hijau: rata-rata turun.</span>
      </div>
    </div>
  );
}
