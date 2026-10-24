import { parse, type DefaultTreeAdapterMap } from "parse5";
type Node = DefaultTreeAdapterMap["node"];
export type GuidanceSection = { heading: string; text: string; kind?: "content" | "navigation" };
const children = (n: Node): Node[] => ("childNodes" in n ? n.childNodes : []);
const tag = (n: Node) => ("tagName" in n ? n.tagName : "");
const excluded = (n: Node) =>
  [
    "script",
    "style",
    "nav",
    "footer",
    "header",
    "aside",
    "form",
    "template",
    "noscript",
    "button",
  ].includes(tag(n)) ||
  ("attrs" in n &&
    n.attrs.some(
      (a) =>
        a.name === "hidden" || (a.name === "aria-hidden" && a.value === "true"),
    ));
function text(n: Node, depth = 0): string {
  if (depth > 80 || excluded(n)) return "";
  return n.nodeName === "#text"
    ? (n as DefaultTreeAdapterMap["textNode"]).value
    : children(n)
        .map((c) => text(c, depth + 1))
        .join(tag(n) === "ul" || tag(n) === "ol" ? "; " : " ");
}
// Preserve headings, definitions and condition lists together. No model-created facts.
export function guidanceSections(
  html: string,
  strict = false,
): GuidanceSection[] {
  if (Buffer.byteLength(html) > (strict ? 2_000_000 : 500000))
    throw Error("WEB_BYTES");
  let main: Node | undefined;
  function find(n: Node, depth = 0) {
    if (depth > 80 || main) return;
    if (tag(n) === "main") {
      main = n;
      return;
    }
    for (const c of children(n)) find(c, depth + 1);
  }
  find(parse(html));
  if (!main) return [];
  const controls = new Map<string, string>();
  const attr = (n: Node, name: string) =>
    "attrs" in n ? n.attrs.find((a) => a.name === name)?.value : undefined;
  function collect(n: Node, depth = 0) {
    if (depth > 80) return;
    if (tag(n) === "button" && attr(n, "aria-controls")) {
      const label = children(n)
        .map((c) => text(c))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      for (const id of attr(n, "aria-controls")!.split(/\s+/))
        controls.set(id, label.slice(0, 180));
    }
    for (const c of children(n)) collect(c, depth + 1);
  }
  collect(main);
  const sections: GuidanceSection[] = [];
  const hierarchy = new Map<number, string>();
  let heading = "",
    parts: string[] = [];
  const flush = () => {
    if (parts.length) {
      sections.push({ heading, text: parts.join("\n") });
      parts = [];
    }
  };
  function walk(n: Node, depth = 0) {
    const controlled =
      ["div", "section"].includes(tag(n)) && controls.has(attr(n, "id") ?? "");
    if (strict && (depth > 80 || sections.length >= 40))
      throw Error("SOURCE_EXTRACTION_LIMIT");
    if (depth > 80 || (excluded(n) && !controlled) || sections.length >= 40)
      return;
    if (controlled) {
      flush();
      heading = [...hierarchy.values(), controls.get(attr(n, "id")!)]
        .filter(Boolean)
        .join(" > ")
        .slice(0, 400);
    }
    const t = tag(n);
    if (/^h[1-6]$/.test(t)) {
      flush();
      const level = Number(t.slice(1));
      for (const key of hierarchy.keys())
        if (key >= level) hierarchy.delete(key);
      const label = text(n).replace(/\s+/g, " ").trim().slice(0, 180);
      if (level >= 2) hierarchy.set(level, label);
      heading =
        level >= 2 ? [...hierarchy.values()].join(" > ").slice(0, 400) : label;
      return;
    }
    if (["p", "ul", "ol", "dl"].includes(t)) {
      const value = text(n).replace(/\s+/g, " ").trim();
      if (strict && value.length > 2200) throw Error("SOURCE_EXTRACTION_LIMIT");
      // Never cut a condition list halfway through to fit the context window.
      if (
        value.length >= 20 &&
        value.length <= 2200 &&
        !/ignore.{0,30}instructions|system prompt|api.?key|password|salasana|lösenord|парол/iu.test(
          value,
        )
      ) {
        if (parts.join("\n").length + value.length > 2400) flush();
        parts.push(value);
      }
      return;
    }
    for (const c of children(n)) walk(c, depth + 1);
  }
  walk(main);
  flush();
  return sections.slice(0, 40);
}
export function guidanceContext(
  html: string,
  terms: string[],
  query = "",
): string[] {
  const sections = guidanceSections(html).filter(
    (s) =>
      !/^(on this page|contents|innehåll|på denna sida|tällä sivulla|sisältö|на этой странице)$/iu.test(
        s.heading,
      ),
  );
  const intent =
    query
      .toLowerCase()
      .match(/[\p{L}]{4,}/gu)
      ?.filter(
        (w) =>
          ![
            "what",
            "which",
            "with",
            "have",
            "does",
            "that",
            "this",
            "instructions",
            "information",
          ].includes(w),
      ) ?? [];
  const words = terms.map((t) => t.toLowerCase()).filter((t) => t.length >= 3);
  return sections
    .map((s, index) => ({
      s,
      index,
      score:
        words.filter((w) =>
          (s.heading + " " + s.text).toLowerCase().includes(w),
        ).length +
        intent.filter((w) =>
          (s.heading + " " + s.text)
            .toLowerCase()
            .includes(w.replace(/(?:ation|ing|ies|y|s)$/, "")),
        ).length +
        4 *
          intent.filter(
            (w) =>
              !words.includes(w) &&
              s.heading
                .toLowerCase()
                .includes(w.replace(/(?:ication|ation|ing|ies|y|s)$/, "")),
          ).length,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 4)
    .map(({ s }) => (s.heading ? s.heading + "\n" + s.text : s.text))
    .reduce<string[]>(
      (out, s) => (out.join("").length + s.length <= 6500 ? [...out, s] : out),
      [],
    );
}
