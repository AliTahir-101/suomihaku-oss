import Link from "next/link";
import { copy, type Locale } from "@/lib/i18n";
export function ComingSoon({
  kind,
  locale,
}: {
  kind: "statistics" | "businesses";
  locale: Locale;
}) {
  const content = copy[kind];
  return (
    <div className="container secondary-page">
      <p className="eyebrow">{content.eyebrow}</p>
      <h1>{content.title}</h1>
      <p className="lead">{content.intro}</p>
      <section className="coming-panel" aria-labelledby="coming-title">
        <div className="coming-symbol" aria-hidden="true">
          {kind === "statistics" ? "↗" : "⌂"}
        </div>
        <span className="source-badge independent">In development</span>
        <h2 id="coming-title">{content.pending}</h2>
        <p>{content.body}</p>
        <Link className="text-link" href={`/${locale}/about`}>
          How we're building trust <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <Link className="text-link" href={`/${locale}`}>
        ← Back to search
      </Link>
    </div>
  );
}
