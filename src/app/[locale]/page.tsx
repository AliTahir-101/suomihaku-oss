import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { pageMetadata } from "@/lib/site-metadata";
export async function generateMetadata() {
  return pageMetadata("/en", await serverLocale());
}
import Link from "next/link";
import { copy } from "@/lib/i18n";
import { TrustCards } from "@/components/trust-cards";
export default async function SearchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const tr = await getTranslator();
  const { locale } = await params;
  return (
    <>
      <section className="hero container">
        <div className="hero-copy">
          <p className="eyebrow">{tr(copy.search.eyebrow)}</p>
          <h1>
            {tr(copy.search.title)}{" "}
            <br />
            <span>{tr(copy.search.emphasis)}</span>
          </h1>
          <p className="lead">{tr(copy.search.intro)}</p>
        </div>
        <div className="nordic-scene" aria-hidden="true">
          <div className="scene-sun" />
          <div className="scene-lake" />
          <div className="scene-island" />
          <div className="scene-tree tree-one" />
          <div className="scene-tree tree-two" />
          <div className="scene-tree tree-three" />
          <span className="scene-label">
            {tr("60° N · A fresh perspective")}
          </span>
        </div>
        <section className="search-card" aria-labelledby="search-label">
          <label id="search-label" htmlFor="question">
            {tr(copy.search.label)}
          </label>
          <textarea
            id="question"
            rows={2}
            disabled
            placeholder={tr(copy.search.placeholder)}
            aria-describedby="search-note"
          />
          <div className="search-bottom">
            <span>
              <span className="small-spark" aria-hidden="true">
                ✦
              </span>{" "}
              {tr("Reliable sources. Clear context.")}
            </span>
            <button className="primary-button" disabled>
              {tr(copy.search.pending)} <span aria-hidden="true">↗</span>
            </button>
          </div>
          <p id="search-note" className="search-note">
            {tr(copy.search.note)}
          </p>
        </section>
        <ul className="topics" aria-label={tr("Planned search topics")}>
          {copy.search.topics.map((topic) => (
            <li key={tr(topic)}>{tr(topic)}</li>
          ))}
        </ul>
      </section>
      <TrustCards />
      <section className="explore-strip container">
        <div>
          <p className="eyebrow">{tr("MORE WAYS TO EXPLORE")}</p>
          <h2>{tr("A better picture of Finland.")}</h2>
        </div>
        <div className="explore-links">
          <Link href={`/${locale}/statistics`}>
            {tr("Explore statistics")}
            <span aria-hidden="true">↗</span>
          </Link>
          <Link href={`/${locale}/services`}>
            {tr("Find services")}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </>
  );
}
