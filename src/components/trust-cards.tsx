import { copy } from "@/lib/i18n";
export function TrustCards() {
  return (
    <section className="trust-section container" aria-labelledby="trust-title">
      <div className="section-heading">
        <p className="eyebrow">{copy.trust.eyebrow}</p>
        <h2 id="trust-title">{copy.trust.title}</h2>
        <p className="muted">{copy.trust.intro}</p>
      </div>
      <div className="card-grid">
        {copy.trust.cards.map((card, index) => (
          <article className="trust-card" key={card.name}>
            <div className="card-top">
              <span className={`source-badge ${card.className}`}>
                {card.tag}
              </span>
              <span className="card-number" aria-hidden="true">
                0{index + 1}
              </span>
            </div>
            <h3>{card.name}</h3>
            <p>{card.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
