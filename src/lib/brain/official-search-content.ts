import { parse, type DefaultTreeAdapterMap } from "parse5";
type Node = DefaultTreeAdapterMap["node"];
function children(n: Node): Node[] {
  return "childNodes" in n ? n.childNodes : [];
}
function tag(n: Node) {
  return "tagName" in n ? n.tagName : "";
}
function excluded(n: Node) {
  return (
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
          a.name === "hidden" ||
          (a.name === "aria-hidden" && a.value === "true"),
      ))
  );
}
function text(n: Node, depth = 0): string {
  if (depth > 100 || excluded(n)) return "";
  return n.nodeName === "#text"
    ? (n as DefaultTreeAdapterMap["textNode"]).value
    : children(n)
        .map((c) => text(c, depth + 1))
        .join("");
}
function normalize(s: string) {
  return s.replace(/\s+/g, " ").trim();
}
export function officialSearchPassages(html: string, includeLists = false): string[] {
  if (Buffer.byteLength(html) > 500000) throw Error("OFFICIAL_SEARCH_BYTES");
  const document = parse(html);
  let main: Node | undefined;
  function find(n: Node, depth = 0) {
    if (depth > 100 || main) return;
    if (tag(n) === "main") {
      main = n;
      return;
    }
    for (const c of children(n)) find(c, depth + 1);
  }
  find(document);
  if (!main) return [];
  const passages: string[] = [];
  function walk(n: Node, depth = 0) {
    if (depth > 100 || excluded(n) || passages.length >= 100) return;
    if (tag(n) === "p" || (includeLists && tag(n) === "li")) {
      const value = normalize(text(n));
      if (
        value.length >= 20 &&
        value.length <= 650 &&
        value.split(" ").length <= 85 &&
        !/(ignore.{0,30}instructions|system prompt|api.?key|password|salasana|lösenord|парол|игнорируй)/iu.test(
          value,
        )
      )
        passages.push(value);
      return;
    }
    for (const c of children(n)) walk(c, depth + 1);
  }
  walk(main);
  return [...new Set(passages)];
}
export function officialSearchExcerpt(
  passages: string[],
  query: string,
  intent: "action" | "definition" = "definition",
): string | null {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter(
      (w) => w.length >= 3 && !["finland", "suomeen", "expenses"].includes(w),
    );
  const ranked = passages
    .map((p, index) => ({
      p,
      index,
      score:
        words.filter((w) => p.toLowerCase().includes(w)).length +
        (intent === "action" &&
        /get|request|find|apply|submit|order|change|tilaa|tilata|saat|löyd|hae|hakea|voit|beställ|hitta|ansök|kan/iu.test(
          p,
        )
          ? 20
          : 0),
    }))
    .filter((x) => (intent === "action" ? x.score >= 20 : x.score > 0))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return ranked[0]?.p ?? null;
}
