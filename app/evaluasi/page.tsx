import type { Metadata } from "next";
import { EvalExplorer } from "@/components/eval-explorer";
import { data, formatLongDate } from "@/lib/data";

export const metadata: Metadata = {
  title: "Evaluasi model",
  description:
    "Metrik MAE, RMSE, MAPE, dan R² untuk model hibrid SARIMAX-LSTM pada data uji harga cabai Kota Cilegon.",
};

export default function EvaluasiPage() {
  const model = data.meta.model;

  return (
    <main id="konten" className="page">
      <header className="page-head">
        <div>
          <h1>Seberapa dekat prediksi dengan harga aktual</h1>
          <p className="page-lede">
            Evaluasi dilakukan pada 358 hari terakhir yang tidak dipakai saat
            pelatihan. Grafik membandingkan harga aktual, prediksi hibrid, dan
            SARIMAX tunggal.
          </p>
        </div>
        <dl className="page-meta">
          <div className="meta-item">
            <dt>Periode uji</dt>
            <dd>
              {formatLongDate(data.commodities.rawit.evaluation.start)} sampai{" "}
              {formatLongDate(data.commodities.rawit.evaluation.end)}
            </dd>
          </div>
          <div className="meta-item">
            <dt>Jumlah hari uji</dt>
            <dd>{data.meta.quality.evaluationRows} hari</dd>
          </div>
          <div className="meta-item">
            <dt>Pembagian data</dt>
            <dd>80% latih, 20% uji, tanpa acak</dd>
          </div>
        </dl>
      </header>

      <EvalExplorer
        items={[data.commodities.rawit, data.commodities.besar].map((commodity) => ({
          key: commodity.key,
          name: commodity.name,
          slug: commodity.slug,
          thresholds: commodity.thresholds,
          evaluation: commodity.evaluation,
        }))}
      />

      <section className="section" aria-labelledby="konfigurasi">
        <div className="section-head">
          <div>
            <h2 id="konfigurasi">Konfigurasi model</h2>
            <p>Parameter yang tersimpan pada berkas model dan dipakai untuk evaluasi.</p>
          </div>
        </div>
        <div className="grid-2">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Struktur SARIMAX</h3>
                <p>Komponen linear, tren, dan musiman mingguan.</p>
              </div>
            </div>
            <div className="panel-body">
              <dl className="fact-list">
                <div className="fact">
                  <dt>Orde non-musiman</dt>
                  <dd>({model.sarimaxOrder.join(", ")})</dd>
                </div>
                <div className="fact">
                  <dt>Orde musiman</dt>
                  <dd>({model.seasonalOrder.join(", ")}), periode 7 hari</dd>
                </div>
                <div className="fact">
                  <dt>Variabel eksogen</dt>
                  <dd>{model.exog.length} fitur kalender dan cuaca</dd>
                </div>
                <div className="fact">
                  <dt>Pembanding</dt>
                  <dd>SARIMAX tanpa koreksi residual LSTM</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Struktur LSTM</h3>
                <p>Komponen non-linear pada residual SARIMAX.</p>
              </div>
            </div>
            <div className="panel-body">
              <dl className="fact-list">
                <div className="fact">
                  <dt>Jendela input</dt>
                  <dd>{model.lookBack} hari residual terakhir</dd>
                </div>
                <div className="fact">
                  <dt>Lapisan</dt>
                  <dd>
                    LSTM {model.lstmUnits} unit, Dense {model.denseUnits}, Dense 1
                  </dd>
                </div>
                <div className="fact">
                  <dt>Dropout</dt>
                  <dd>{model.dropout}</dd>
                </div>
                <div className="fact">
                  <dt>Keluaran</dt>
                  <dd>Koreksi residual yang ditambahkan ke SARIMAX</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
        <p className="footnote">
          Model dilatih ulang dengan seed 42 pada data latih. Data uji dipertahankan
          berurutan agar tidak terjadi kebocoran informasi dari masa depan.
        </p>
      </section>
    </main>
  );
}
