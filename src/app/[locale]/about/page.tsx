import { pageMetadata } from "@/lib/site-metadata";
import { TrustCards } from "@/components/trust-cards";
import { copy } from "@/lib/i18n";
export const metadata = pageMetadata("/en/about");
export default function About() {
  return (
    <>
      <section className="container secondary-page about-intro">
        <p className="eyebrow">{copy.about.eyebrow}</p>
        <h1>{copy.about.title}</h1>
        <p className="lead">{copy.about.intro}</p>
        <div className="principles">
          <h2>What you can expect</h2>
          <p>
            We're building this in small, verified releases. This preview
            contains no live answers, statistics or business listings.
          </p>
          <p>
            Future answers will show their sources and freshness. If evidence is
            missing or unclear, the answer should say so. Business sponsorship
            will stay separate from evidence quality.
          </p>
          <h2>Go directly to the source</h2>
          <p>
            While we build, visit{" "}
            <a href="https://migri.fi/en/home">
              the Finnish Immigration Service
            </a>
            , <a href="https://www.suomi.fi/frontpage/">Suomi.fi</a> or{" "}
            <a href="https://stat.fi/en">Statistics Finland</a> for information
            from those organisations.
          </p>
        </div>
      </section>
      <TrustCards />
    </>
  );
}
