"use client";

import { useEffect, useRef, useState } from "react";
import {
  formatAxisValue,
  formatChartValue,
  formatLongDate,
  formatShortDate,
} from "@/lib/format";

export interface ChartPoint {
  date: string;
  value: number;
}

export interface ChartSeries {
  label: string;
  color: string;
  points: ChartPoint[];
  dashed?: boolean;
  bar?: boolean;
  fill?: boolean;
  width?: number;
}

export interface ChartThreshold {
  value: number;
  label: string;
  tone: "amber" | "red" | "green";
}

export interface ChartMarker {
  date: string;
  label?: string;
}

interface TimeSeriesChartProps {
  series: ChartSeries[];
  thresholds?: ChartThreshold[];
  markers?: ChartMarker[];
  format: "rupiah" | "number" | "percent";
  height?: number;
  ariaLabel: string;
  includeZero?: boolean;
  zeroLine?: boolean;
  footnote?: string;
}

const TONE_VAR = {
  amber: "var(--amber)",
  red: "var(--red)",
  green: "var(--green)",
};

function niceTicks(min: number, max: number, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    const base = Number.isFinite(min) ? min : 0;
    const delta = Math.abs(base) * 0.1 || 1;
    min = base - delta;
    max = base + delta;
  }
  const span = max - min;
  const rough = span / (count - 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const error = rough / power;
  const mult = error >= 7.5 ? 10 : error >= 3 ? 5 : error >= 1.5 ? 2 : 1;
  const step = mult * power;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step * 0.001; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  if (ticks.length < 2) ticks.push(start + step);
  return ticks;
}

function buildLinePath(
  points: [number, number][],
  closeTo?: number,
): string {
  if (!points.length) return "";
  const [startX, startY] = points[0];
  let path = `M ${startX.toFixed(2)} ${startY.toFixed(2)}`;
  for (let i = 1; i < points.length; i += 1) {
    path += ` L ${points[i][0].toFixed(2)} ${points[i][1].toFixed(2)}`;
  }
  if (closeTo != null && points.length) {
    const [lastX] = points[points.length - 1];
    path += ` L ${lastX.toFixed(2)} ${closeTo.toFixed(2)} L ${startX.toFixed(
      2,
    )} ${closeTo.toFixed(2)} Z`;
  }
  return path;
}

export function TimeSeriesChart({
  series,
  thresholds = [],
  markers = [],
  format,
  height = 340,
  ariaLabel,
  includeZero = false,
  zeroLine = false,
  footnote,
}: TimeSeriesChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(880);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next) setWidth(Math.max(300, Math.round(next)));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const dates = Array.from(
    new Set(series.flatMap((item) => item.points.map((point) => point.date))),
  ).sort();
  const indexByDate = new Map(dates.map((date, index) => [date, index]));

  const values = series.flatMap((item) => item.points.map((point) => point.value));
  if (includeZero) values.push(0);
  for (const threshold of thresholds) values.push(threshold.value);

  if (!dates.length || !values.length) {
    return (
      <div className="empty-state">
        <strong>Data grafik belum tersedia</strong>
        <p>Perbarui data model, lalu muat ulang halaman ini.</p>
      </div>
    );
  }

  const ticks = niceTicks(Math.min(...values), Math.max(...values), 5);
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const chartHeight = width < 540 ? Math.min(height, 280) : height;
  const margin =
    width < 540
      ? { top: 22, right: 16, bottom: 34, left: 52 }
      : { top: 24, right: 24, bottom: 36, left: 66 };
  const plotW = width - margin.left - margin.right;
  const plotH = chartHeight - margin.top - margin.bottom;
  const plotBottom = margin.top + plotH;

  const x = (index: number) =>
    margin.left + (dates.length === 1 ? plotW / 2 : (index / (dates.length - 1)) * plotW);
  const y = (value: number) =>
    margin.top + ((yMax - value) / (yMax - yMin || 1)) * plotH;

  const xTickCount = Math.max(3, Math.min(8, Math.floor(width / 118)));
  const xTickIndices = Array.from(
    new Set(
      Array.from({ length: xTickCount }, (_, i) =>
        Math.round((i / (xTickCount - 1)) * (dates.length - 1)),
      ),
    ),
  );

  const firstDate = dates[0];
  const lastDate = dates[dates.length - 1];

  const tooltipDate = hoverIndex != null ? dates[hoverIndex] : null;
  const tooltipRows = tooltipDate
    ? series
        .map((item) => {
          const point = item.points.find((entry) => entry.date === tooltipDate);
          return point ? { label: item.label, color: item.color, value: point.value } : null;
        })
        .filter((row): row is { label: string; color: string; value: number } => Boolean(row))
    : [];

  function handlePointer(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const local = ((event.clientX - rect.left) / rect.width) * width;
    if (local < margin.left || local > width - margin.right) {
      setHoverIndex(null);
      return;
    }
    const ratio = (local - margin.left) / plotW;
    const index = Math.round(ratio * (dates.length - 1));
    setHoverIndex(Math.max(0, Math.min(dates.length - 1, index)));
  }

  const tooltipLeft =
    hoverIndex != null
      ? Math.max(12, Math.min(88, (x(hoverIndex) / width) * 100))
      : 0;

  return (
    <>
      <div
        ref={wrapRef}
        className="chart-wrap"
        onPointerMove={handlePointer}
        onPointerLeave={() => setHoverIndex(null)}
      >
        <svg
          className="chart-svg"
          viewBox={`0 0 ${width} ${chartHeight}`}
          role="img"
          aria-label={ariaLabel}
        >
          {ticks.map((tick) => (
            <g key={`y-${tick}`}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--line)"
                strokeWidth="1"
              />
              <text
                x={margin.left - 9}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize="10.5"
                fill="var(--muted)"
              >
                {formatAxisValue(tick, format)}
              </text>
            </g>
          ))}

          {zeroLine && (
            <line
              x1={margin.left}
              x2={width - margin.right}
              y1={y(0)}
              y2={y(0)}
              stroke="var(--line-strong)"
              strokeWidth="1.2"
            />
          )}

          {markers.map((marker) => {
            const index = indexByDate.get(marker.date);
            if (index == null) return null;
            return (
              <line
                key={`marker-${marker.date}`}
                x1={x(index)}
                x2={x(index)}
                y1={margin.top}
                y2={plotBottom}
                stroke="var(--amber)"
                strokeWidth="1"
                strokeDasharray="2 4"
                opacity="0.55"
              />
            );
          })}

          {thresholds.map((threshold) => {
            const yy = y(threshold.value);
            const shortLabel = threshold.label.split(" Rp")[0];
            const labelY = threshold.tone === "red" ? yy - 5 : yy + 12;
            return (
              <g key={`threshold-${threshold.label}`}>
                <line
                  x1={margin.left}
                  x2={width - margin.right}
                  y1={yy}
                  y2={yy}
                  stroke={TONE_VAR[threshold.tone]}
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                  opacity="0.85"
                />
                <text
                  x={width - margin.right - 2}
                  y={labelY}
                  textAnchor="end"
                  fontSize="9.5"
                  fill={TONE_VAR[threshold.tone]}
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}

          {xTickIndices.map((index) => (
            <text
              key={`x-${dates[index]}`}
              x={x(index)}
              y={chartHeight - 10}
              textAnchor={
                index === 0 ? "start" : index === dates.length - 1 ? "end" : "middle"
              }
              fontSize="10.5"
              fill="var(--muted)"
            >
              {dates[index] ? formatShortDate(dates[index]) : ""}
            </text>
          ))}

          {series.map((item) => {
            const pointMap = new Map(item.points.map((point) => [point.date, point.value]));
            const segments: [number, number][][] = [];
            let current: [number, number][] = [];
            dates.forEach((date, index) => {
              const value = pointMap.get(date);
              if (value == null) {
                if (current.length) segments.push(current);
                current = [];
                return;
              }
              current.push([x(index), y(value)]);
            });
            if (current.length) segments.push(current);

            if (item.bar) {
              const barWidth = Math.max(1, (plotW / dates.length) * 0.55);
              return (
                <g key={`bar-${item.label}`}>
                  {item.points.map((point) => {
                    const index = indexByDate.get(point.date);
                    if (index == null) return null;
                    const top = Math.min(y(point.value), y(0));
                    const barHeight = Math.abs(y(point.value) - y(0));
                    return (
                      <rect
                        key={`${item.label}-${point.date}`}
                        x={x(index) - barWidth / 2}
                        y={top}
                        width={barWidth}
                        height={Math.max(1, barHeight)}
                        fill={item.color}
                        opacity="0.55"
                      />
                    );
                  })}
                </g>
              );
            }

            return (
              <g key={`line-${item.label}`}>
                {item.fill &&
                  segments.map((segment, index) => (
                    <path
                      key={`fill-${item.label}-${index}`}
                      d={buildLinePath(segment, plotBottom)}
                      fill={item.color}
                      opacity="0.07"
                    />
                  ))}
                {segments.map((segment, index) => (
                  <path
                    key={`segment-${item.label}-${index}`}
                    d={buildLinePath(segment)}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={item.width ?? 2}
                    strokeDasharray={item.dashed ? "5 4" : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            );
          })}

          {hoverIndex != null && (
            <line
              x1={x(hoverIndex)}
              x2={x(hoverIndex)}
              y1={margin.top}
              y2={plotBottom}
              stroke="var(--ink)"
              strokeWidth="1"
              opacity="0.3"
            />
          )}
        </svg>

        {tooltipDate && tooltipRows.length > 0 && (
          <div
            className="chart-tooltip"
            style={{ left: `${tooltipLeft}%`, top: 8, transform: "translate(-50%, 0)" }}
            role="status"
          >
            <div className="chart-tooltip-date">{formatLongDate(tooltipDate)}</div>
            {tooltipRows.map((row) => (
              <div className="tooltip-row" key={row.label}>
                <span className="tooltip-key">
                  <span
                    className="tooltip-swatch"
                    style={{ background: row.color }}
                    aria-hidden="true"
                  />
                  {row.label}
                </span>
                <span className="tooltip-value">
                  {formatChartValue(row.value, format)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="legend" aria-hidden="true">
        {series.map((item) => (
          <span className="legend-item" key={`legend-${item.label}`}>
            <span
              className={`legend-line${item.dashed ? " dashed" : ""}`}
              style={{ color: item.color }}
            />
            {item.label}
          </span>
        ))}
        {thresholds.map((threshold) => (
          <span
            className="legend-item"
            key={`legend-threshold-${threshold.label}`}
            style={{ color: TONE_VAR[threshold.tone] }}
          >
            <span className="legend-line dashed" />
            {threshold.label}
          </span>
        ))}
        {markers.length > 0 && (
          <span className="legend-item" style={{ color: "var(--amber)" }}>
            <span className="legend-box" />
            Periode hari besar
          </span>
        )}
      </div>

      {(footnote || firstDate) && (
        <div className="chart-foot">
          <span>
            {firstDate} sampai {lastDate}
          </span>
          {footnote && <span>{footnote}</span>}
        </div>
      )}
    </>
  );
}
