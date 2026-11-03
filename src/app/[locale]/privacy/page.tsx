import { getTranslator, serverLocale } from "@/lib/i18n-server";
import { pageMetadata } from "@/lib/site-metadata";
import { aiInteractionNotice, privacySections } from "@/lib/privacy-notice";

export async function generateMetadata() {
  return pageMetadata("/en/privacy", await serverLocale());
}

export default async function Privacy() {
  const tr = await getTranslator();
  return (
    <article
      className="container secondary-page"
      style={{ overflowWrap: "anywhere" }}
    >
      <h1>{tr("Privacy notice")}</h1>
      <div className="principles">
        <h2>{tr("Controller")}</h2>
        <p>
          {tr("NextGen Folks, sole trader (toiminimi), Business ID 3537982-3.")}
        </p>
        <p>
          <a href="mailto:info@nextgenfolks.com">{"info@nextgenfolks.com"}</a>
        </p>
        {privacySections.map((section) => (
          <section key={section.title}>
            <h2>{tr(section.title)}</h2>
            {section.paragraphs.map((text) => (
              <p key={text}>{tr(text)}</p>
            ))}
            {section.title === "Your rights" && (
              <p>
                {tr(
                  "You may lodge a complaint with the Finnish Data Protection Ombudsman.",
                )}{" "}
                <a href="https://tietosuoja.fi">{"tietosuoja.fi"}</a>
              </p>
            )}
          </section>
        ))}
        <h2>{tr("AI interaction")}</h2>
        <p>{tr(aiInteractionNotice)}</p>
      </div>
    </article>
  );
}
