import { createHash } from "node:crypto";
import { sourcePolicy, readableUrl } from "./web-policy";
import { guidanceSections, type GuidanceSection } from "./web-sections";
import type { WebPage } from "./web-search";
export function cachePermitted(url: string) {
  try {
    const policy = sourcePolicy(url);
    return policy.kind === "official" && policy.mode === "adapt";
  } catch {
    return false;
  }
}
export function prepareSavedPage(page: WebPage) {
  readableUrl(page.url);
  if (!cachePermitted(page.url)) throw Error("SOURCE_STORAGE_NOT_APPROVED");
  const sections = guidanceSections(page.html).filter(
    (s) => s.text.length > 50,
  );
  const text = sections.map((s) => s.heading + "\n" + s.text).join("\n\n");
  if (
    !sections.length ||
    text.length < 150 ||
    text.length > 40000 ||
    /(?:\.\.\.|…)\s*(?:$|\n)|just a moment|verify you are human|access denied/iu.test(
      text,
    )
  )
    throw Error("SOURCE_INCOMPLETE");
  const chunks = sections
    .map((s) => s.heading + "\n" + s.text)
    .filter((t) => Buffer.byteLength(t) <= 2900);
  // Never silently index only a prefix of a large page.
  if (chunks.length !== sections.length || chunks.length > 24)
    throw Error("SOURCE_CHUNK_LIMIT");
  const lang = page.html.match(/<html[^>]+lang=["']([a-z]{2})/i)?.[1] ?? "und";
  return {
    sections,
    chunks,
    language: lang,
    fingerprint: createHash("sha256")
      .update(JSON.stringify(sections))
      .digest("hex"),
  };
}
export function savedHtml(sections: GuidanceSection[]) {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return (
    "<main>" +
    sections
      .map(
        (s) =>
          "<h2>" +
          esc(s.heading) +
          "</h2>" +
          s.text
            .split("\n")
            .map((t) => "<p>" + esc(t) + "</p>")
            .join(""),
      )
      .join("") +
    "</main>"
  );
}
export function savedFresh(checkedAt: Date, action = false, now = Date.now()) {
  return now - checkedAt.getTime() < (action ? 24 : 72) * 3600000;
}
export function savedUsable(checkedAt: Date, now = Date.now()) {
  return now - checkedAt.getTime() < 7 * 86400000;
}
