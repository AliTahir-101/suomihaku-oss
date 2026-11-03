import { InlineTextLink } from "@/components/inline-text-link";
import { searchTimeouts } from "@/lib/brain/search-timeouts";
import { BrainChat } from "@/components/brain-chat";
import { chatEnabled } from "@/lib/brain/chat-contract";
import { readSearchSettings } from "@/lib/brain/chat-settings";
import { currentIdentity } from "@/lib/auth";
import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { pageMetadata } from "@/lib/site-metadata";
export async function generateMetadata() {
  return pageMetadata("/en", await serverLocale());
}
import { copy } from "@/lib/i18n";
import { TrustCards } from "@/components/trust-cards";
export default async function SearchPage() {
  const tr = await getTranslator();
  const language = await serverLocale();
  const enabled = chatEnabled(process.env);
  const identity = enabled ? await currentIdentity() : null;
  const settings = enabled
    ? await readSearchSettings().catch(() => null)
    : null;
  const showChat = !!settings && ((settings.live && process.env.BRAIN_PUBLIC_CHAT_ENABLED === "true") || !!identity?.admin);
  return (
    <div className="home-search-page">
      <section className="hero container">
        <div className="hero-copy">
          <p className="eyebrow">{tr(copy.search.eyebrow)}</p>
          <h1>
            {tr(copy.search.title)} <br />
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
        {showChat ? (
          <BrainChat
            key={`${identity?.id ?? "public"}:${language}`}
            language={language}
            owner={identity?.id ?? "public"}
            requestTimeoutMs={searchTimeouts(process.env, !!identity?.admin, settings?.maxQuestionSeconds).deliveryMs}
          />
        ) : (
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
              <InlineTextLink
                text={tr(copy.search.note)}
                anchor={tr("statistics")}
                href={`/${language}/statistics`}
              />
            </p>
          </section>
        )}
        <ul className="topics" aria-label={tr("Planned search topics")}>
          {copy.search.topics.map((topic) => (
            <li key={tr(topic)}>{tr(topic)}</li>
          ))}
        </ul>
      </section>
      {showChat ? <details className="home-trust-details container">
        <summary>{tr(copy.trust.eyebrow)}</summary>
        <TrustCards />
      </details> : <TrustCards />}

    </div>
  );
}
