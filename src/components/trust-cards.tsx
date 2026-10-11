import { getTranslator } from "@/lib/i18n-server";
import { copy } from "@/lib/i18n";
export async function TrustCards() {
  const tr = await getTranslator();
  return (
    <section className="trust-section container" aria-labelledby="trust-title">
      <div className="section-heading">
        <p className="eyebrow">{tr(copy.trust.eyebrow)}</p>
        <h2 id="trust-title">{tr(copy.trust.title)}</h2>
        <p className="muted">{tr(copy.trust.intro)}</p>
      </div>
      <div className="card-grid">
        {copy.trust.cards.map((card, index) => (
          <article className="trust-card" key={tr(card.name)}>
            <div className="card-top">
              <span className={`source-badge ${card.className}`}>
                {tr(card.tag)}
              </span>
              <span className="card-number" aria-hidden="true">
                0{index + 1}
              </span>
            </div>
            <h3>{tr(card.name)}</h3>
            <p>{tr(card.text)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
