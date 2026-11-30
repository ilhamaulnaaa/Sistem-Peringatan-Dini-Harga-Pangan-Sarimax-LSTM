"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="konten" className="page">
      <div className="state-page">
        <div className="state-card">
          <h1>Data dashboard gagal dimuat</h1>
          <p>
            Berkas data atau halaman tidak dapat dibaca. Coba muat ulang. Jika
            masalah berlanjut, jalankan <code>npm run data</code> untuk menyusun
            ulang data dari folder dokumentasi model.
          </p>
          {error.digest && <p className="hint">Kode kesalahan: {error.digest}</p>}
          <div className="state-actions">
            <button type="button" className="btn" onClick={reset}>
              Muat ulang data
            </button>
            <Link className="btn btn-ghost" href="/">
              Kembali ke ringkasan
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
