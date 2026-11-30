export type StatusTone = "hijau" | "kuning" | "merah";

export interface Thresholds {
  waspada: number;
  operasiPasar: number;
}

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 1,
});

export function formatRupiah(value: number, withPrefix = true) {
  const prefix = withPrefix ? "Rp" : "";
  return `${prefix}${rupiahFormatter.format(Math.round(value))}`;
}

export function formatDecimal(value: number) {
  return decimalFormatter.format(value);
}

export function formatPercent(value: number, digits = 1) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const longDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const monthFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "short",
  timeZone: "UTC",
});

const monthYearFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const weekdayFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatShortDate(iso: string) {
  return shortDateFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export function formatLongDate(iso: string) {
  return longDateFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export function formatWeekday(iso: string) {
  return weekdayFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export function formatMonth(iso: string) {
  return monthFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export function formatMonthYear(iso: string) {
  return monthYearFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export function statusInfo(tone: StatusTone) {
  switch (tone) {
    case "merah":
      return {
        label: "Siaga",
        short: "Siaga",
        note: "Harga mencapai ambang operasi pasar.",
        action: "Siapkan operasi pasar dan intervensi pasokan.",
      };
    case "kuning":
      return {
        label: "Waspada",
        short: "Waspada",
        note: "Harga di atas ambang waspada, belum mencapai ambang operasi pasar.",
        action: "Tingkatkan pemantauan stok dan harga harian.",
      };
    default:
      return {
        label: "Normal",
        short: "Normal",
        note: "Harga berada di bawah ambang waspada.",
        action: "Pemantauan rutin tetap berjalan.",
      };
  }
}

export function statusFromPrice(price: number, thresholds: Thresholds): StatusTone {
  if (price >= thresholds.operasiPasar) return "merah";
  if (price >= thresholds.waspada) return "kuning";
  return "hijau";
}

export function formatAxisValue(value: number, format: "rupiah" | "number" | "percent") {
  if (format === "percent") {
    return `${value.toLocaleString("id-ID", { maximumFractionDigits: 0 })}%`;
  }
  if (format === "rupiah") {
    if (Math.abs(value) >= 1000000) {
      return `Rp${(value / 1000000).toLocaleString("id-ID", {
        maximumFractionDigits: 1,
      })} jt`;
    }
    if (Math.abs(value) >= 1000) {
      return `Rp${Math.round(value / 1000)} rb`;
    }
    return `Rp${Math.round(value)}`;
  }
  return value.toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

export function formatChartValue(value: number, format: "rupiah" | "number" | "percent") {
  if (format === "rupiah") return formatRupiah(value);
  if (format === "percent") return `${formatDecimal(value)}%`;
  return formatDecimal(value);
}
