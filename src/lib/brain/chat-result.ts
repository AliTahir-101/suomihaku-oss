import type { ChatMemory } from "./chat-memory";
import type { BrainAnswer } from "./answer";
import { safeSource } from "./chat-sources";
export type DataTable = {
  headers: string[];
  rows: string[][];
  caption?: string;
  leadingLabels?: string[];
};
export type ChatResult = {
  /** Server-computed requested result tables; narration may position, never rewrite them. */
  tables?: DataTable[];
  markdown: string;
  sources: BrainAnswer["sources"];
  memory?: ChatMemory;
  directoryCoverage?: "non-exhaustive-service-records";
};
const escape = (s: string) =>
  s.replace(/[\\`*_<>{}\[\]#|]/g, "\\$&").replace(/[\r\n]+/g, " ");

// Only formatter-supplied values get emphasis; source text remains escaped.
function emphasize(text: string, values: string[] = []) {
  const choices = [...new Set(values.filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (!choices.length) return escape(text);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${choices.map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}])`,
    "gu",
  );
  let end = 0;
  let output = "";
  for (const match of text.matchAll(pattern)) {
    output += escape(text.slice(end, match.index)) + `**${escape(match[0])}**`;
    end = match.index + match[0].length;
  }
  return output + escape(text.slice(end));
}

export function citedAnswer(a: BrainAnswer): ChatResult {
  const sources = a.sources.filter((s) => safeSource(s.url));
  const cite = sources.map((_, i) => `[${i + 1}](#source-${i + 1})`).join(" ");
  const periodLabel = {
    en: "Data period",
    fi: "Tietojen ajanjakso",
    sv: "Dataperiod",
    ru: "Период данных",
  }[a.language];
  const periods = sources.flatMap((s, i) => {
    const dates = s.period.split("/");
    if (
      !dates.every(
        (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)),
      )
    )
      return [];
    const formatted = dates.map((d) =>
      new Intl.DateTimeFormat(a.language, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(d)),
    );
    return [
      `${periodLabel}: **${escape(formatted.join(" – "))}** [${i + 1}](#source-${i + 1})`,
    ];
  });
  const rows = a.rows.map((r) => {
    const paragraphs = r.paragraphs ?? r.facts;
    const body = paragraphs
      .map(
        (f) =>
          `${paragraphs.length > 1 ? "- " : ""}${emphasize(f, r.emphasis)}${cite ? " " + cite : ""}`,
      )
      .join(paragraphs.length > 1 ? "\n" : "\n\n");
    return [`### ${escape(r.name)}`, r.station && escape(r.station), body]
      .filter(Boolean)
      .join("\n\n");
  });
  return {
    sources,
    markdown: [
      `## ${escape(a.title)}`,
      ...periods,
      ...rows,
      ...a.notes.map(escape),
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}
