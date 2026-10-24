import {
  extractSource,
  sourceChunks,
  SOURCE_TEXT_BYTES,
} from "./source-extraction";
import { createHash } from "node:crypto";
import { sourcePolicy, readableUrl } from "./web-policy";
import { type GuidanceSection } from "./web-sections";
import type { WebPage } from "./web-search";
export function cachePermitted(url: string) {
  try {
    const policy = sourcePolicy(url);
    return policy.kind === "official" && policy.mode === "adapt";
  } catch {
    return false;
  }
}
export function sourceFingerprint(sections: GuidanceSection[]) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        version: sections.some(s => s.kind !== undefined) ? "strict-sections-v5" : "strict-sections-v4",
        sections: sections.map(({ heading, text, kind }) => ({ heading, text, ...(kind ? {kind} : {}) })),
      }),
    )
    .digest("hex");
}
export function currentExtraction(
  fingerprint: string,
  sections: unknown,
): boolean {
  if (
    !Array.isArray(sections) ||
    !sections.length ||
    sections.some(
      (s) => !s || typeof s.heading !== "string" || typeof s.text !== "string" ||
        (s.kind !== undefined && s.kind !== "content" && s.kind !== "navigation"),
    )
  )
    return false;
  return fingerprint === sourceFingerprint(sections);
}
export function prepareSavedPage(page: WebPage) {
  readableUrl(page.url);
  if (!cachePermitted(page.url)) throw Error("SOURCE_STORAGE_NOT_APPROVED");
  const sections = extractSource(page.html, page.url);
  const text = sections.filter(s => s.kind !== "navigation").map((s) => s.heading + "\n" + s.text).join("\n\n");
  if (
    !sections.length ||
    text.length < 150 ||
    Buffer.byteLength(text) > SOURCE_TEXT_BYTES ||
    /(?:\.\.\.|…)\s*(?:$|\n)|just a moment|verify you are human|access denied/iu.test(
      text,
    )
  )
    throw Error("SOURCE_INCOMPLETE");
  const chunks = sourceChunks(sections);
  const lang =
    page.html
      .match(/<html[^>]+lang=["']([a-z]{2,3}(?:-[a-z0-9]{2,8})*)["']/i)?.[1]
      ?.toLowerCase() ?? "und";
  return {
    sections,
    chunks,
    language: lang,
    fingerprint: sourceFingerprint(sections),
  };
}
export function savedHtml(sections: GuidanceSection[]) {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return (
    "<main>" +
    sections
      .filter(s => s.kind !== "navigation")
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
export const SOURCE_ACTION_FRESH_MS = 24 * 3600000;
export function savedFresh(checkedAt: Date, action = false, now = Date.now()) {
  return now - checkedAt.getTime() < (action ? SOURCE_ACTION_FRESH_MS : 72 * 3600000);
}
export function savedUsable(checkedAt: Date, now = Date.now()) {
  // Age schedules refresh; it does not revoke a last-good saved snapshot.
  return Number.isFinite(checkedAt.getTime()) && checkedAt.getTime() <= now;
}
