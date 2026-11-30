export default function Loading() {
  return (
    <main id="konten" className="page" aria-busy="true" aria-label="Memuat dashboard">
      <div className="skeleton-page" style={{ paddingLeft: 0, paddingRight: 0 }}>
        <div className="skeleton skeleton-title" />
        <div className="skeleton" style={{ height: 20, width: "60%" }} />
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" style={{ height: 300 }} />
      </div>
      <p className="hint">Menyiapkan data harga dan proyeksi.</p>
    </main>
  );
}
