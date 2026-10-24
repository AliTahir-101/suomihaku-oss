import { createHash } from "node:crypto";
import {
  extractSource,
  sourceChunks,
  type SourceSection,
} from "./source-extraction";
import { sourceFingerprint } from "./web-cache-policy";
const fields = [
  "summary",
  "description",
  "instructions",
  "conditions",
] as const;
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function ptvDescription(raw: unknown, language: string) {
  if (
    !["fi", "sv", "en", "ru"].includes(language) ||
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw)
  )
    throw Error("PTV_DESCRIPTION_SCHEMA");
  const v = raw as Record<string, unknown>;
  if (typeof v.name !== "string" || !v.name.trim() || v.name.length > 500)
    throw Error("PTV_DESCRIPTION_TITLE");
  const parts = fields.flatMap((field) => {
    const value = v[field];
    if (value === undefined || value === null || value === "") return [];
    if (typeof value !== "string" || Buffer.byteLength(value) > 128000)
      throw Error("PTV_DESCRIPTION_SIZE");
    return [{ field, value }];
  });
  if (!parts.length) throw Error("PTV_DESCRIPTION_EMPTY");
  // PTV publishes text/Markdown. Preserve its words; never interpret markup as executable HTML.
  const sections: SourceSection[] = extractSource(
    "<main><h1>" +
      esc(v.name) +
      "</h1>" +
      parts
        .map(
          (p) =>
            "<h2>" +
            p.field +
            "</h2>" +
            p.value
              .split(/\n\s*\n/)
              .map((t) => "<p>" + esc(t) + "</p>")
              .join(""),
        )
        .join("") +
      "</main>",
  );
  const chunks = sourceChunks(sections);
  if (!chunks.length) throw Error("PTV_DESCRIPTION_EMPTY");
  return {
    title: v.name,
    sections,
    chunks,
    fingerprint: sourceFingerprint(sections),
  };
}
export function ptvDocumentId(
  buildId: string,
  serviceId: string,
  language: string,
  space: string,
) {
  return createHash("sha256")
    .update(JSON.stringify([buildId, serviceId, language, space]))
    .digest("hex");
}
