import type { Metadata } from "next";
import { Archivo, Bitter } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { data } from "@/lib/data";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const bitter = Bitter({
  subsets: ["latin"],
  variable: "--font-bitter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Siaga Cabai | Peringatan Dini Harga Cabai Kota Cilegon",
    template: "%s | Siaga Cabai Cilegon",
  },
  description:
    "Dashboard peringatan dini harga cabai Kota Cilegon dengan model hibrid SARIMAX-LSTM, proyeksi 30 hari, dan evaluasi model.",
};

const themeScript = `
(function () {
  try {
    var saved = localStorage.getItem("tema");
    var theme = saved === "gelap" || saved === "terang"
      ? saved
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "gelap" : "terang");
    document.documentElement.dataset.theme = theme;
  } catch (error) {
    document.documentElement.dataset.theme = "terang";
  }
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${archivo.variable} ${bitter.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell lastDataDate={data.meta.dataRange.end}>{children}</AppShell>
      </body>
    </html>
  );
}
