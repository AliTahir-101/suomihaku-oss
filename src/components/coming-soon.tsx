import { getTranslator } from "@/lib/i18n-server";
import Link from "next/link";
import { copy, type Locale } from "@/lib/i18n";
export async function ComingSoon({
  kind,
  locale,
}: {
  kind: "statistics" | "businesses";
  locale: Locale;
}) {
  const tr = await getTranslator();
  const content = copy[kind];
  return (
    <div className="container secondary-page">
      <p className="eyebrow">{tr(content.eyebrow)}</p>
      <h1>{tr(content.title)}</h1>
      <p className="lead">{tr(content.intro)}</p>
      <section className="coming-panel" aria-labelledby="coming-title">
        <div className="coming-symbol" aria-hidden="true">
          {kind === "statistics" ? "↗" : "⌂"}
        </div>
        <span className="source-badge independent">{tr("In development")}</span>
        <h2 id="coming-title">{tr(content.pending)}</h2>
        <p>{tr(content.body)}</p>
        <Link className="text-link" href={`/${locale}/about`}>
          {tr("How we're building trust")}
          <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <Link className="text-link" href={`/${locale}`}>
        {tr("← Back to search")}
      </Link>
    </div>
  );
}
