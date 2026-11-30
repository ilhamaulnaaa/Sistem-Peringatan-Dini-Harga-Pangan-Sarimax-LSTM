"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatLongDate } from "@/lib/format";

const NAV = [
  { href: "/", label: "Ringkasan" },
  { href: "/prediksi", label: "Prediksi 30 hari" },
  { href: "/evaluasi", label: "Evaluasi model" },
  { href: "/faktor", label: "Faktor dan data" },
  { href: "/tentang", label: "Metode dan laporan" },
] as const;

function Brand() {
  return (
    <Link className="brand" href="/">
      <div className="brand-kicker">Sistem peringatan dini</div>
      <div className="brand-title">
        Siaga
        <span>Cabai</span>
      </div>
      <div className="brand-place">Kota Cilegon, Banten</div>
    </Link>
  );
}

function NavList({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="nav" aria-label="Navigasi utama">
      <div className="nav-label">Pemantauan</div>
      {NAV.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className="nav-link"
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ThemeToggle() {
  const toggleTheme = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "gelap" ? "terang" : "gelap";
    root.dataset.theme = next;
    try {
      window.localStorage.setItem("tema", next);
    } catch {
      // Penyimpanan lokal dapat diblokir; tema tetap berlaku di sesi ini.
    }
  };

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Ganti tema terang atau gelap"
      onClick={toggleTheme}
    >
      <span className="theme-label theme-label-gelap">Tema gelap</span>
      <span className="theme-label theme-label-terang">Tema terang</span>
      <span className="theme-mark" aria-hidden="true" />
    </button>
  );
}

export function AppShell({
  children,
  lastDataDate,
}: {
  children: React.ReactNode;
  lastDataDate: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) {
      dialog.showModal();
    } else if (!menuOpen && dialog.open) {
      dialog.close();
    }
  }, [menuOpen]);

  return (
    <>
      <a className="skip-link" href="#konten">
        Lewati ke konten
      </a>
      <div className="shell">
        <aside className="sidebar">
          <Brand />
          <NavList pathname={pathname} />
          <div className="sidebar-foot">
            <div className="snapshot">
              <span>Data harga terakhir</span>
              <strong>{formatLongDate(lastDataDate)}</strong>
              <span>Model hibrid SARIMAX-LSTM</span>
            </div>
            <ThemeToggle />
          </div>
        </aside>

        <div className="main">
          <header className="mobile-bar">
            <div className="mobile-brand">
              <strong>Siaga Cabai</strong>
              <span>Cilegon</span>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={() => setMenuOpen(true)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" fill="none">
                <path
                  d="M3 5.5h14M3 10h14M3 14.5h14"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>

          {children}

          <footer className="site-foot">
            <p>
              Dashboard studi kasus ketahanan pangan, Program Studi Informatika,
              Fakultas Teknik, Universitas Sultan Ageng Tirtayasa 2026. Data harga:
              PIHPS Nasional (Bank Indonesia) dan berkas model. Data cuaca: Open-Meteo.
            </p>
            <p>Model hibrid SARIMAX-LSTM. Hasil prediksi bukan pengganti keputusan lapangan.</p>
          </footer>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="nav-dialog"
        aria-label="Menu navigasi"
        onClose={() => setMenuOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setMenuOpen(false);
        }}
      >
        <div className="nav-sheet">
          <div className="nav-sheet-head">
            <Brand />
            <button
              type="button"
              className="icon-button"
              aria-label="Tutup menu navigasi"
              onClick={() => setMenuOpen(false)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" fill="none">
                <path
                  d="M5 5l10 10M15 5L5 15"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <NavList pathname={pathname} onNavigate={() => setMenuOpen(false)} />
          <div className="sidebar-foot">
            <div className="snapshot">
              <span>Data harga terakhir</span>
              <strong>{formatLongDate(lastDataDate)}</strong>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </dialog>
    </>
  );
}
