import dashboard from "@/data/dashboard.json";
import {
  formatLongDate,
  formatRupiah,
  statusFromPrice,
  type StatusTone,
  type Thresholds,
} from "@/lib/format";

export type { StatusTone, Thresholds };
export {
  formatAxisValue,
  formatChartValue,
  formatDecimal,
  formatLongDate,
  formatMonth,
  formatMonthYear,
  formatPercent,
  formatRupiah,
  formatShortDate,
  formatWeekday,
  statusFromPrice,
  statusInfo,
} from "@/lib/format";

export type CommodityKey = "rawit" | "besar";

export interface PricePoint {
  date: string;
  price: number;
  holiday: boolean;
}

export interface ForecastPoint {
  date: string;
  horizon: number;
  sarimax: number;
  lstm: number;
  hybrid: number;
  status: StatusTone;
}

export interface EvaluationPoint {
  date: string;
  actual: number;
  sarimax: number;
  lstm: number;
  hybrid: number;
  status: StatusTone;
}

export interface Metrics {
  mae: number;
  rmse: number;
  mape: number;
  r2: number;
}

export interface HolidayAnalysis {
  peak: string;
  avgWindow: number;
  avgBefore: number;
  peakPrice: number;
  deltaPct: number;
}

export interface CommodityData {
  key: CommodityKey;
  name: string;
  shortName: string;
  slug: string;
  modelDir: string;
  thresholds: Thresholds;
  status: StatusTone;
  current: { date: string; price: number };
  changes: { d7: number | null; d30: number | null; d365: number | null };
  stats: {
    source: string;
    start: string;
    end: string;
    min: number;
    minDate: string;
    max: number;
    maxDate: string;
    avg: number;
    rangePct: number;
  };
  monthly2026: { month: string; avg: number; min: number; max: number }[];
  forecast: ForecastPoint[];
  next: {
    d1: ForecastPoint;
    d7: ForecastPoint;
    d30: ForecastPoint;
  };
  crossing: ForecastPoint | null;
  priceSeries: PricePoint[];
  evaluation: {
    start: string;
    end: string;
    n: number;
    series: EvaluationPoint[];
    metrics: { hybrid: Metrics; sarimax: Metrics };
    errorByMonth: { month: string; mae: number }[];
  };
  recentStatus: { date: string; price: number; status: StatusTone }[];
  holidayAnalysis: HolidayAnalysis[];
  correlations: { lag: number; variable: string; r: number; n: number }[];
  statusCounts: { hijau: number; kuning: number; merah: number };
}

export interface WeatherPoint {
  date: string;
  temp: number;
  rain: number;
  humidity: number;
  wind: number;
  holiday: boolean;
}

export interface DashboardData {
  meta: {
    generatedAt: string;
    title: string;
    dataRange: { start: string; end: string; days: number };
    forecastRange: { start: string; end: string };
    sources: string[];
    updateScript: string;
    model: {
      name: string;
      sarimaxOrder: number[];
      seasonalOrder: number[];
      lookBack: number;
      lstmUnits: number;
      denseUnits: number;
      dropout: number;
      trainRatio: number;
      exog: string[];
    };
    quality: {
      priceRows: number;
      weatherRows: number;
      missingPriceDates: string[];
      missingWeatherDates: string[];
      evaluationRows: number;
    };
    authors: { name: string; nim: string }[];
  };
  commodities: Record<CommodityKey, CommodityData>;
  weather: WeatherPoint[];
  days: { date: string; holiday: boolean; peak: boolean }[];
  holidayPeaks: string[];
}

export const data = dashboard as unknown as DashboardData;

export const commodityKeys: CommodityKey[] = ["rawit", "besar"];

export const commodities = commodityKeys.map((key) => data.commodities[key]);

export function sliceSeries<T>(series: T[], count: number) {
  return series.slice(Math.max(0, series.length - count));
}

export function forecastCounts(
  forecast: ForecastPoint[],
  thresholds: Thresholds,
) {
  const counts: Record<StatusTone, number> = { hijau: 0, kuning: 0, merah: 0 };
  for (const point of forecast) {
    counts[statusFromPrice(point.hybrid, thresholds)] += 1;
  }
  return counts;
}

export function firstCrossing(
  forecast: ForecastPoint[],
  thresholds: Thresholds,
) {
  return (
    forecast.find((point) => point.hybrid >= thresholds.operasiPasar) ?? null
  );
}

export function buildRecommendations(commodity: CommodityData) {
  const counts = forecastCounts(commodity.forecast, commodity.thresholds);
  const crossing = firstCrossing(commodity.forecast, commodity.thresholds);
  const items: { title: string; body: string }[] = [];

  if (crossing) {
    items.push({
      title: `Siapkan opsi operasi pasar mulai ${formatLongDate(crossing.date)}`,
      body: `Proyeksi harga menyentuh ${formatRupiah(commodity.thresholds.operasiPasar)} pada hari ke-${crossing.horizon}. Konfirmasi ketersediaan stok dan anggaran sebelum tanggal tersebut.`,
    });
  } else {
    items.push({
      title: "Belum ada proyeksi yang melewati ambang operasi pasar",
      body: `Seluruh 30 hari proyeksi berada di bawah ${formatRupiah(commodity.thresholds.operasiPasar)}. Namun ${
        counts.kuning + counts.merah
      } hari masih berstatus waspada atau siaga terhadap ambang waspada.`,
    });
  }

  if (commodity.status === "kuning" || counts.kuning > 0) {
    items.push({
      title: "Pantau harga dan stok pedagang setiap hari",
      body: `Harga acuan ${formatRupiah(commodity.current.price)} per kg berada di atas ambang waspada ${formatRupiah(commodity.thresholds.waspada)}. Catat perubahan pasokan dari sentra produksi.`,
    });
  } else {
    items.push({
      title: "Pertahankan pemantauan rutin",
      body: `Harga acuan ${formatRupiah(commodity.current.price)} per kg masih di bawah ambang waspada ${formatRupiah(commodity.thresholds.waspada)}. Fokus pemantauan pada perubahan pasokan dan permintaan mingguan.`,
    });
  }

  items.push({
    title: "Verifikasi sinyal sebelum mengambil keputusan",
    body: "Model memakai cuaca dan kalender, bukan data stok riil. Bandingkan proyeksi dengan harga pasar hari ini dan informasi lapangan dari Dinas Perdagangan.",
  });

  return items;
}
