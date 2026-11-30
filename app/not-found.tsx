import Link from "next/link";

export default function NotFound() {
  return (
    <main id="konten" className="page">
      <div className="state-page">
        <div className="state-card">
          <h1>Halaman tidak ditemukan</h1>
          <p>
            Alamat yang dibuka tidak tersedia di dashboard. Gunakan menu untuk
            kembali ke ringkasan atau halaman prediksi.
          </p>
          <div className="state-actions">
            <Link className="btn" href="/">
              Kembali ke ringkasan
            </Link>
            <Link className="btn btn-ghost" href="/prediksi">
              Buka prediksi 30 hari
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
