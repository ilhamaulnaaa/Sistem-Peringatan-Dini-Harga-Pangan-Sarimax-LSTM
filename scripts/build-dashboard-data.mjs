#!/usr/bin/env node
/**
 * Menyusun data dashboard dari CSV keluaran model SARIMAX-LSTM.
 * Sumber data tidak diubah. Jalankan ulang setelah model/prediksi diperbarui:
 *   npm run data
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sourceDir = path.join(root, "documentation", "sarimax_lstm");
const outputDir = path.join(root, "data");
const publicDataDir = path.join(root, "public", "data");

const COMMODITIES = [
  {
    key: "rawit",
    name: "Cabai Rawit Merah",
    shortName: "Rawit merah",
    slug: "cabai_rawit_merah",
    column: "Cabai Rawit Merah",
    thresholds: { waspada: 70000, operasiPasar: 75000 },
    modelDir: "saved_models/cabai_rawit_merah",
  },
  {
    key: "besar",
    name: "Cabai Merah Besar",
    shortName: "Merah besar",
    slug: "cabai_merah_besar",
    column: "Cabai Merah Besar",
    thresholds: { waspada: 55000, operasiPasar: 60000 },
    modelDir: "saved_models/cabai_merah_besar",
  },
];

const HARI_BESAR_PEAKS = [
  "2022-05-02",
  "2022-07-09",
  "2023-04-22",
  "2023-06-29",
  "2024-04-10",
  "2024-06-17",
  "2025-03-31",
  "2025-06-07",
  "2026-03-20",
  "2026-05-27",
];

function readCsv(file) {
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").trim();
  const lines = text.split(/\r?\n/);
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",");
    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index]?.trim() ?? "";
    });
    return row;
  });
}

const round = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function isoDay(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDay(date);
}

function dayDiff(a, b) {
  return Math.round(
    (new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000,
  );
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function pearson(xs, ys) {
  const n = xs.length;
  const mx = mean(xs);
  const my = mean(ys);
  let numerator = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    numerator += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return null;
  return numerator / Math.sqrt(dx * dy);
}

function computeMetrics(actual, predicted) {
  const n = actual.length;
  const mae = actual.reduce((sum, value, i) => sum + Math.abs(value - predicted[i]), 0) / n;
  const rmse = Math.sqrt(
    actual.reduce((sum, value, i) => sum + (value - predicted[i]) ** 2, 0) / n,
  );
  const mape =
    (actual.reduce((sum, value, i) => sum + Math.abs((value - predicted[i]) / value), 0) / n) * 100;
  const actualMean = mean(actual);
  const ssRes = actual.reduce((sum, value, i) => sum + (value - predicted[i]) ** 2, 0);
  const ssTot = actual.reduce((sum, value) => sum + (value - actualMean) ** 2, 0);
  return {
    mae: round(mae, 1),
    rmse: round(rmse, 1),
    mape: round(mape, 2),
    r2: round(1 - ssRes / ssTot, 4),
  };
}

function statusFor(price, thresholds) {
  if (price >= thresholds.operasiPasar) return "merah";
  if (price >= thresholds.waspada) return "kuning";
  return "hijau";
}

// ---------------------------------------------------------------------------
// Baca sumber
// ---------------------------------------------------------------------------
const priceRows = readCsv(path.join(sourceDir, "harga_cabai_cilegon_cleaned.csv"));
const weatherRows = readCsv(path.join(sourceDir, "data_cuaca_cilegon_2022_2026.csv"));

const weatherByDate = new Map(
  weatherRows.map((row) => [
    row.Date,
    {
      date: row.Date,
      temp: Number(row.temperature_2m_mean),
      rain: Number(row.precipitation_sum),
      humidity: Number(row.relative_humidity_2m_mean),
      wind: Number(row.wind_speed_10m_max),
    },
  ]),
);

const peakSet = new Set(HARI_BESAR_PEAKS);
const holidayWindow = (date) =>
  HARI_BESAR_PEAKS.some((peak) => {
    const diff = dayDiff(peak, date);
    return diff >= -14 && diff <= 3;
  });

const days = priceRows.map((row) => ({
  date: row.tanggal,
  rawit: Number(row["Cabai Rawit Merah"]),
  besar: Number(row["Cabai Merah Besar"]),
  weather: weatherByDate.get(row.tanggal) ?? null,
  holiday: holidayWindow(row.tanggal),
  peak: peakSet.has(row.tanggal),
}));

const firstDay = days[0].date;
const lastDay = days[days.length - 1].date;

// Kelengkapan tanggal
const missingDates = [];
for (let d = firstDay; d <= lastDay; d = addDays(d, 1)) {
  if (!priceRows.some((row) => row.tanggal === d)) missingDates.push(d);
}

const weatherMissing = days.filter((day) => !day.weather).map((day) => day.date);

// ---------------------------------------------------------------------------
// Data cuaca ringkas untuk grafik
// ---------------------------------------------------------------------------
const weather = days
  .filter((day) => day.weather)
  .map((day) => ({ date: day.date, ...day.weather, holiday: day.holiday }));

// ---------------------------------------------------------------------------
// Evaluasi dan proyeksi per komoditas
// ---------------------------------------------------------------------------
const commodities = {};

for (const config of COMMODITIES) {
  const evalRows = readCsv(
    path.join(sourceDir, "outputs", `hasil_prediksi_${config.slug}.csv`),
  );
  const forecastRows = readCsv(
    path.join(sourceDir, "outputs", `proyeksi_30hari_${config.slug}.csv`),
  );

  const evaluationSeries = evalRows.map((row) => ({
    date: row.Tanggal,
    actual: Number(row.Harga_Aktual),
    sarimax: round(Number(row.Prediksi_SARIMAX), 1),
    lstm: round(Number(row.Koreksi_Residual_LSTM), 1),
    hybrid: round(Number(row.Prediksi_Hybrid), 1),
    status: statusFor(Number(row.Harga_Aktual), config.thresholds),
  }));

  const actual = evaluationSeries.map((row) => row.actual);
  const hybridPred = evaluationSeries.map((row) => row.hybrid);
  const sarimaxPred = evaluationSeries.map((row) => row.sarimax);

  const forecast = forecastRows.map((row) => {
    const hybrid = round(Number(row.Prediksi_Hybrid), 1);
    return {
      date: row.Tanggal,
      horizon: Number(row.Horizon_Hari),
      sarimax: round(Number(row.Prediksi_SARIMAX), 1),
      lstm: round(Number(row.Koreksi_Residual_LSTM), 1),
      hybrid,
      status: statusFor(hybrid, config.thresholds),
    };
  });

  const priceSeries = days.map((day) => ({
    date: day.date,
    price: day[config.key],
    holiday: day.holiday,
  }));

  const prices2026 = days.filter((day) => day.date.startsWith("2026-"));
  const in2026 = prices2026.map((day) => ({ date: day.date, price: day[config.key] }));
  const minPoint = in2026.reduce((a, b) => (b.price < a.price ? b : a));
  const maxPoint = in2026.reduce((a, b) => (b.price > a.price ? b : a));
  const avg2026 = mean(in2026.map((row) => row.price));

  const monthly2026 = [];
  for (let month = 1; month <= 12; month += 1) {
    const monthKey = `2026-${String(month).padStart(2, "0")}`;
    const rows = in2026.filter((row) => row.date.startsWith(monthKey));
    if (!rows.length) continue;
    const values = rows.map((row) => row.price);
    monthly2026.push({
      month: monthKey,
      avg: Math.round(mean(values)),
      min: Math.min(...values),
      max: Math.max(...values),
    });
  }

  const current = priceSeries[priceSeries.length - 1];
  const priceAt = (date) => priceSeries.find((row) => row.date === date)?.price ?? null;
  const change = (daysBack) => {
    const past = priceAt(addDays(current.date, -daysBack));
    if (past == null) return null;
    return round(((current.price - past) / past) * 100, 2);
  };

  const next1 = forecast.find((row) => row.horizon === 1);
  const next7 = forecast.find((row) => row.horizon === 7);
  const next30 = forecast.find((row) => row.horizon === 30);

  // Status aktual selama 14 hari terakhir
  const recentStatus = priceSeries.slice(-14).map((row) => ({
    date: row.date,
    price: row.price,
    status: statusFor(row.price, config.thresholds),
  }));

  // Hari pertama proyeksi menyentuh ambang operasi pasar
  const crossing = forecast.find((row) => row.hybrid >= config.thresholds.operasiPasar) ?? null;

  // Analisis jendela hari besar
  const holidayAnalysis = HARI_BESAR_PEAKS.filter(
    (peak) => peak >= firstDay && peak <= lastDay,
  ).map((peak) => {
    const windowRows = priceSeries.filter((row) => {
      const diff = dayDiff(peak, row.date);
      return diff >= -14 && diff <= 3;
    });
    const beforeRows = priceSeries.filter((row) => {
      const diff = dayDiff(peak, row.date);
      return diff < -14 && diff >= -44;
    });
    const values = windowRows.map((row) => row.price);
    const avgWindow = mean(values);
    const avgBefore = mean(beforeRows.map((row) => row.price));
    return {
      peak,
      avgWindow: Math.round(avgWindow),
      avgBefore: Math.round(avgBefore),
      peakPrice: Math.max(...values),
      deltaPct: round(((avgWindow - avgBefore) / avgBefore) * 100, 1),
    };
  });

  // Korelasi perubahan harga harian dengan cuaca (lag 1 sampai 7)
  const changes = [];
  for (let i = 1; i < priceSeries.length; i += 1) {
    const prev = priceSeries[i - 1].price;
    const currentPrice = priceSeries[i].price;
    if (prev > 0) {
      changes.push({
        date: priceSeries[i].date,
        pct: ((currentPrice - prev) / prev) * 100,
      });
    }
  }
  const weatherAt = new Map(weather.map((row) => [row.date, row]));
  const correlations = [];
  for (const lag of [1, 3, 7]) {
    for (const variable of [
      { key: "rain", label: "Curah hujan" },
      { key: "temp", label: "Suhu rata-rata" },
      { key: "humidity", label: "Kelembapan" },
      { key: "wind", label: "Kecepatan angin" },
    ]) {
      const xs = [];
      const ys = [];
      for (const changeRow of changes) {
        const weatherRow = weatherAt.get(addDays(changeRow.date, -lag));
        if (!weatherRow) continue;
        xs.push(weatherRow[variable.key]);
        ys.push(changeRow.pct);
      }
      correlations.push({
        lag,
        variable: variable.label,
        r: round(pearson(xs, ys) ?? 0, 3),
        n: xs.length,
      });
    }
  }

  // Distribusi error hybrid per bulan
  const evalByMonth = new Map();
  for (const row of evaluationSeries) {
    const key = row.date.slice(0, 7);
    if (!evalByMonth.has(key)) evalByMonth.set(key, []);
    evalByMonth.get(key).push(Math.abs(row.actual - row.hybrid));
  }
  const errorByMonth = [...evalByMonth.entries()].map(([month, values]) => ({
    month,
    mae: Math.round(mean(values)),
  }));

  commodities[config.key] = {
    key: config.key,
    name: config.name,
    shortName: config.shortName,
    slug: config.slug,
    modelDir: config.modelDir,
    thresholds: config.thresholds,
    status: statusFor(current.price, config.thresholds),
    current,
    changes: { d7: change(7), d30: change(30), d365: change(365) },
    stats: {
      source: "PIHPS Nasional, diolah",
      start: in2026[0].date,
      end: in2026[in2026.length - 1].date,
      min: minPoint.price,
      minDate: minPoint.date,
      max: maxPoint.price,
      maxDate: maxPoint.date,
      avg: Math.round(avg2026),
      rangePct: round(((maxPoint.price - minPoint.price) / minPoint.price) * 100, 1),
    },
    monthly2026,
    forecast,
    next: { d1: next1, d7: next7, d30: next30 },
    crossing,
    priceSeries,
    evaluation: {
      start: evaluationSeries[0].date,
      end: evaluationSeries[evaluationSeries.length - 1].date,
      n: evaluationSeries.length,
      series: evaluationSeries,
      metrics: {
        hybrid: computeMetrics(actual, hybridPred),
        sarimax: computeMetrics(actual, sarimaxPred),
      },
      errorByMonth,
    },
    recentStatus,
    holidayAnalysis,
    correlations,
    statusCounts: {
      hijau: forecast.filter((row) => row.status === "hijau").length,
      kuning: forecast.filter((row) => row.status === "kuning").length,
      merah: forecast.filter((row) => row.status === "merah").length,
    },
  };
}

const payload = {
  meta: {
    generatedAt: new Date().toISOString(),
    title: "Sistem Peringatan Dini Harga Cabai Kota Cilegon",
    dataRange: { start: firstDay, end: lastDay, days: days.length },
    forecastRange: {
      start: commodities.rawit.forecast[0].date,
      end: commodities.rawit.forecast[commodities.rawit.forecast.length - 1].date,
    },
    sources: [
      "PIHPS Nasional (Bank Indonesia)",
      "Cuaca Cilegon (Open-Meteo, arsip dan prakiraan)",
      "Kalender hari besar keagamaan 2022-2026",
    ],
    updateScript: "update_realtime_data.py",
    model: {
      name: "Hybrid SARIMAX-LSTM",
      sarimaxOrder: [1, 1, 1],
      seasonalOrder: [1, 0, 1, 7],
      lookBack: 14,
      lstmUnits: 64,
      denseUnits: 32,
      dropout: 0.2,
      trainRatio: 0.8,
      exog: [
        "hari_ke",
        "bulan",
        "is_akhir_pekan",
        "is_hari_besar",
        "temperature_2m_mean_lag1",
        "precipitation_sum_lag1",
        "relative_humidity_2m_mean_lag1",
        "wind_speed_10m_max_lag1",
      ],
    },
    quality: {
      priceRows: days.length,
      weatherRows: weather.length,
      missingPriceDates: missingDates,
      missingWeatherDates: weatherMissing,
      evaluationRows: commodities.rawit.evaluation.n,
    },
    authors: [
      { name: "Emejleano Rusmin Nggepo", nim: "3337230024" },
      { name: "Murfid Muhyiddin", nim: "3337230017" },
      { name: "M Andi Setya Rahman", nim: "3337230018" },
      { name: "Ilham Maulana", nim: "3337230023" },
      { name: "Muhammad Faiz Bintang Pratama", nim: "3337230040" },
      { name: "Muhammad Daffi Maulana", nim: "3337230080" },
    ],
  },
  commodities,
  weather,
  days: days.map((day) => ({
    date: day.date,
    holiday: day.holiday,
    peak: day.peak,
  })),
  holidayPeaks: HARI_BESAR_PEAKS,
};

fs.mkdirSync(outputDir, { recursive: true });
fs.mkdirSync(publicDataDir, { recursive: true });

const jsonPath = path.join(outputDir, "dashboard.json");
fs.writeFileSync(jsonPath, JSON.stringify(payload));

for (const config of COMMODITIES) {
  for (const file of [
    `hasil_prediksi_${config.slug}.csv`,
    `proyeksi_30hari_${config.slug}.csv`,
  ]) {
    fs.copyFileSync(
      path.join(sourceDir, "outputs", file),
      path.join(publicDataDir, file),
    );
  }
}
fs.copyFileSync(
  path.join(sourceDir, "harga_cabai_cilegon_cleaned.csv"),
  path.join(publicDataDir, "harga_cabai_cilegon_cleaned.csv"),
);
fs.copyFileSync(
  path.join(sourceDir, "data_cuaca_cilegon_2022_2026.csv"),
  path.join(publicDataDir, "data_cuaca_cilegon_2022_2026.csv"),
);

const size = fs.statSync(jsonPath).size;
console.log(`data/dashboard.json  ${(size / 1024).toFixed(1)} KB`);
console.log(`Rentang harga      ${firstDay} s.d. ${lastDay} (${days.length} hari)`);
console.log(`Tanggal hilang     ${missingDates.length} harga, ${weatherMissing.length} cuaca`);
for (const key of Object.keys(commodities)) {
  const c = commodities[key];
  console.log(
    `${c.name.padEnd(21)} Rp${c.current.price.toLocaleString("id-ID")} | ` +
      `MAPE hybrid ${c.evaluation.metrics.hybrid.mape}% | ` +
      `MAPE SARIMAX ${c.evaluation.metrics.sarimax.mape}%`,
  );
}
