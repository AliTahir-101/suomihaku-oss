import { InlineTextLink } from "@/components/inline-text-link";
import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { pageMetadata } from "@/lib/site-metadata";
import { TrustCards } from "@/components/trust-cards";
import { copy } from "@/lib/i18n";
export async function generateMetadata() {
  return pageMetadata("/en/about", await serverLocale());
}
export default async function About() {
  const tr = await getTranslator();
  const locale = await serverLocale();
  return (
    <>
      <section className="container secondary-page about-intro">
        <p className="eyebrow">{tr(copy.about.eyebrow)}</p>
        <h1>{tr(copy.about.title)}</h1>
        <p className="lead">{tr(copy.about.intro)}</p>
        <div className="principles">
          <h2>{tr("What you can expect")}</h2>
          <p>
            <InlineTextLink
              text={tr(
                "Explore published statistics and service information today. AI answers and business listings are still being prepared.",
              )}
              anchor={tr("published statistics")}
              href={`/${locale}/statistics`}
            />
          </p>
          <p>
            {tr(
              "Future answers will show their sources and freshness. If evidence is missing or unclear, the answer should say so. Business sponsorship will stay separate from evidence quality.",
            )}
          </p>
          <h2>{tr("Go directly to the source")}</h2>
          <p>
            {tr("While we build, visit")}{" "}
            <a href="https://migri.fi/en/home">
              {tr("the Finnish Immigration Service")}
            </a>
            , <a href="https://www.suomi.fi/frontpage/">{tr("Suomi.fi")}</a>{" "}
            {tr("or")}{" "}
            <a href="https://stat.fi/en">{tr("Statistics Finland")}</a>{" "}
            {tr("for information from those organisations.")}
          </p>
        </div>
      </section>
      <TrustCards />
    </>
  );
}
