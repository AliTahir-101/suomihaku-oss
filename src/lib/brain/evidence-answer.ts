import type { ChatResult } from "./chat-result";
import type { BrainLanguage } from "./answer";
import type { WebEvidence } from "./web-search";
import { safeSource } from "./chat-sources";
import { sourcePolicy } from "./web-policy";
import { secondaryCopy, adaptationCopy } from "./web-narration";
export type AnswerEvidence = {
  id: number;
  kind: "database" | "official" | "context";
  text: string;
  sources: ChatResult["sources"];
};
export type AnswerDocument = {
  coverage: "complete" | "partial";
  blocks: {
    kind: "paragraph" | "steps" | "table";
    headers: string[];
    rows: { cells: string[]; evidence: number[] }[];
  }[];
};
export function evidencePackets(
  data: ChatResult[],
  web: WebEvidence[],
): AnswerEvidence[] {
  const packets: AnswerEvidence[] = [];
  for (const result of data.slice(0, 4)) {
    if (
      !result.sources.length ||
      result.sources.some((s) => !safeSource(s.url))
    )
      continue;
    packets.push({
      id: packets.length + 1,
      kind: result.mappedCoverage ? "context" : "database",
      text: (result.directoryCoverage ? "Directory coverage: non-exhaustive service records, not a physical-facility inventory or complete public/private count.\n" : "") + result.markdown.replace(/\[\d+\]\(#source-\d+\)/g, ""),
      sources: result.sources,
    });
  }
  for (const row of web.slice(0, 4)) {
    if (row.savedState === "stale" || sourcePolicy(row.url).mode !== "adapt")
      continue;
    const text = (row.passages ?? [row.quote]).filter(Boolean).join("\n\n");
    if (!text) continue;
    packets.push({
      id: packets.length + 1,
      kind: sourcePolicy(row.url).kind === "official" ? "official" : "context",
      text,
      sources: [
        {
          url: row.url,
          period: "",
          version: "web-pilot",
          retrievedAt: row.retrievedAt,
          ...(row.sourceUpdatedAt
            ? { sourceUpdatedAt: row.sourceUpdatedAt }
            : {}),
        },
      ],
    });
  }
  return packets;
}
const cellSchema = {
  type: "object",
  additionalProperties: false,
  required: ["cells", "evidence"],
  properties: {
    cells: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: { type: "string", maxLength: 650 },
    },
    evidence: {
      type: "array",
      minItems: 1,
      maxItems: 3,
      uniqueItems: true,
      items: { type: "integer", minimum: 1, maximum: 8 },
    },
  },
};
const blockSchema = (kind: "paragraph" | "steps" | "table") => ({
  type: "object",
  additionalProperties: false,
  required: ["kind", "headers", "rows"],
  properties: {
    kind: { type: "string", enum: [kind] },
    headers: {
      type: "array",
      minItems: kind === "table" ? 2 : 0,
      maxItems: kind === "table" ? 4 : 0,
      items: { type: "string", maxLength: 60 },
    },
    rows: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        ...cellSchema,
        properties: {
          ...cellSchema.properties,
          cells: {
            type: "array",
            minItems: kind === "table" ? 2 : 1,
            maxItems: kind === "table" ? 4 : 1,
            items: { type: "string", maxLength: 650 },
          },
        },
      },
    },
  },
});
export const answerDocumentSchema = {
  type: "object",
  additionalProperties: false,
  required: ["coverage", "blocks"],
  properties: {
    coverage: { type: "string", enum: ["complete", "partial"] },
    blocks: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        anyOf: [
          blockSchema("paragraph"),
          blockSchema("steps"),
          blockSchema("table"),
        ],
      },
    },
  },
};
const numbers = (s: string) =>
  s.match(/[-−+]?\d+(?:[., \u00a0]\d+)*/g)?.map((n) =>
    n
      .replace(/[ \u00a0]/g, "")
      .replace(/,(?=\d{3}(?:\D|$))/g, "")
      .replace(",", "."),
  ) ?? [];
export function checkAnswerDocument(
  raw: unknown,
  evidence: AnswerEvidence[],
): AnswerDocument {
  const d = raw as AnswerDocument;
  if (
    !d ||
    !["complete", "partial"].includes(d.coverage) ||
    !Array.isArray(d.blocks) ||
    !d.blocks.length ||
    d.blocks.length > 4
  )
    throw Error("ANSWER_SHAPE");
  let total = 0;
  for (const b of d.blocks) {
    if (
      !["paragraph", "steps", "table"].includes(b.kind) ||
      !Array.isArray(b.headers) ||
      !Array.isArray(b.rows) ||
      !b.rows.length ||
      b.rows.length > 6
    )
      throw Error("ANSWER_SHAPE");
    if (
      b.kind === "table"
        ? b.headers.length < 2 || b.headers.length > 4
        : b.headers.length !== 0
    )
      throw Error("ANSWER_SHAPE");
    for (const h of b.headers)
      if (typeof h !== "string" || h.length > 60 || /[<>\[\]\n]/.test(h))
        throw Error("ANSWER_HEADER");
    for (const r of b.rows) {
      // Multiple prose cells carry the same provenance; join without dropping text.
      if (
        b.kind !== "table" &&
        Array.isArray(r.cells) &&
        r.cells.length > 1 &&
        r.cells.every((c) => typeof c === "string")
      )
        r.cells = [r.cells.join(" ")];
      if (
        ++total > 10 ||
        !Array.isArray(r.cells) ||
        r.cells.length !== (b.kind === "table" ? b.headers.length : 1) ||
        !Array.isArray(r.evidence) ||
        !r.evidence.length ||
        r.evidence.length > 3 ||
        new Set(r.evidence).size !== r.evidence.length
      )
        throw Error("ANSWER_SHAPE");
      const supporting = r.evidence.map((id) =>
        evidence.find((e) => e.id === id),
      );
      if (supporting.some((e) => !e)) throw Error("ANSWER_CITATION");
      const support = supporting
        .map((e) => e!.text + " " + e!.sources.map((s) => s.period).join(" "))
        .join(" ");
      for (const text of r.cells) {
        if (
          typeof text !== "string" ||
          !text.trim() ||
          text.length > 650 ||
          /https?:|[<>\[\]\n]/i.test(text)
        )
          throw Error("ANSWER_TEXT");
        if (
          numbers([...b.headers, text].join(" ")).some(
            (n) => !numbers(support).includes(n),
          )
        )
          throw Error("ANSWER_NUMBER");
      }
    }
  }
  return d;
}
const plain = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/[\\`*_{}|#~]/g, "\\$&");
export function renderAnswerDocument(
  d: AnswerDocument,
  evidence: AnswerEvidence[],
  language: BrainLanguage,
): ChatResult {
  const sources: ChatResult["sources"] = [];
  let previousAuthority = "";
  const row = (r: AnswerDocument["blocks"][number]["rows"][number]) => {
    const packets = r.evidence.map((id) => evidence.find((e) => e.id === id)!);
    const refs = [
      ...new Set(
        packets.flatMap((p) =>
          p.sources.map((s) => {
            let i = sources.findIndex(
              (x) => x.url === s.url && x.period === s.period,
            );
            if (i < 0) {
              i = sources.length;
              sources.push(s);
            }
            return i + 1;
          }),
        ),
      ),
    ];
    const text = r.cells.map((value) =>
      plain(value).replace(/\d+(?:[., \u00a0]\d+)*/g, "**$&**"),
    );
    const authority = packets.some((p) => p.kind === "context") ? "context" : "official";
    if (authority === "context" && previousAuthority !== authority)
      text[0] = secondaryCopy[language] + " " + text[0];
    previousAuthority = authority;
    text[text.length - 1] +=
      " " + refs.map((id) => `[${id}](#source-${id})`).join(" ");
    return text;
  };
  const markdown = d.blocks
    .map((b) =>
      b.kind === "table"
        ? "| " +
          b.headers.map(plain).join(" | ") +
          " |\n| " +
          b.headers.map(() => "---").join(" | ") +
          " |\n" +
          b.rows.map((r) => "| " + row(r).join(" | ") + " |").join("\n")
        : b.rows
            .map((r, i) => (b.kind === "steps" ? `${i + 1}. ` : "") + row(r)[0])
            .join(b.kind === "steps" ? "\n" : "\n\n"),
    )
    .join("\n\n");
  const note = {
    en: "This answers only the part supported by the available sources.",
    fi: "Tämä vastaa vain siihen osaan, jota saatavilla olevat lähteet tukevat.",
    sv: "Detta besvarar endast den del som stöds av tillgängliga källor.",
    ru: "Ответ охватывает только ту часть, которую подтверждают доступные источники.",
  }[language];
  const attribution = sources.some((s) => s.url.includes("wikipedia.org"))
    ? `\n\n${adaptationCopy[language]} [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).`
    : "";
  const cc = sources.some((s) =>
    ["www.suomi.fi", "infofinland.fi", "www.infofinland.fi"].includes(
      new URL(s.url).hostname,
    ),
  )
    ? "\n\n[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)"
    : "";
  return {
    markdown:
      (d.coverage === "partial" ? note + "\n\n" : "") +
      markdown +
      attribution +
      cc,
    sources,
  };
}
