import { municipalityForUrl, municipalPageSelection } from "./ingestion/municipal-sources";
import { parse, type DefaultTreeAdapterMap } from "parse5";
type Node = DefaultTreeAdapterMap["node"];
export type SourceSection = { heading: string; text: string; kind?: "content" | "navigation" };
export const SOURCE_TEXT_BYTES = 128000;
export const SOURCE_MAX_CHUNKS = 96;
const tag = (n: Node) => ("tagName" in n ? n.tagName : "");
const kids = (n: Node): Node[] => ("childNodes" in n ? n.childNodes : []);
const attr = (n: Node, k: string) =>
  "attrs" in n ? n.attrs.find((a) => a.name === k)?.value : undefined;
const ignored = (n: Node) =>
  [
    "script",
    "style",
    "nav",
    "header",
    "footer",
    "aside",
    "form",
    "template",
    "noscript",
    "button",
  ].includes(tag(n)) ||
  attr(n, "role") === "navigation" ||
  attr(n, "hidden") !== undefined ||
  attr(n, "aria-hidden") === "true";
function plain(n: Node, depth = 0): string {
  if (depth > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
  if (ignored(n)) return "";
  if (n.nodeName === "#text")
    return (n as DefaultTreeAdapterMap["textNode"]).value;
  return kids(n)
    .map((c) => plain(c, depth + 1))
    .join(["ul", "ol", "dl"].includes(tag(n)) ? "\n" : " ");
}
function navigationList(n: Node): boolean {
  let links = 0, outside = "", otherLink = false;
  function visit(v: Node, linked = false, depth = 0) {
    if (depth > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
    if (ignored(v)) return;
    if (tag(v) === "a") {
      const href = attr(v, "href") ?? "";
      const webLink = /^(?:https?:|\/|#|\.?\.?\/)/i.test(href) ||
        (!!href && !/^[a-z][a-z0-9+.-]*:/i.test(href));
      if (webLink) links++;
      else otherLink = true;
      linked = linked || webLink;
    }
    if (v.nodeName === "#text" && !linked)
      outside += (v as DefaultTreeAdapterMap["textNode"]).value;
    for (const child of kids(v)) visit(child, linked, depth + 1);
  }
  visit(n);
  return links > 0 && !otherLink && !outside.trim();
}
// Municipal news-card lists are navigation previews, not page instructions.
// Keep their original text for provenance; require the observed card structure,
// excluded same-site destinations and only numeric dates outside the links.
function municipalPreviewList(n: Node, sourceUrl?: string): boolean {
  if (!sourceUrl || !municipalityForUrl(sourceUrl)) return false;
  const items = kids(n).filter(c => tag(c) === "li");
  if (!items.length || !items.every(item => (attr(item, "class") ?? "").split(/\s+/).includes("card"))) return false;
  return items.every(item => {
    let links = 0, linkedHeading = false, valid = true, outside = "";
    function visit(v: Node, linked = false, heading = false, depth = 0) {
      if (depth > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
      if (ignored(v)) return;
      heading ||= /^h[1-6]$/.test(tag(v));
      if (tag(v) === "a") {
        try {
          const u = new URL(attr(v, "href") ?? "", sourceUrl);
          valid &&= u.origin === new URL(sourceUrl!).origin &&
            municipalPageSelection(u.href)?.reason === "municipal-out-of-scope" &&
            /\/(news|uutiset|nyheter|events|tapahtumat|evenemang)\//.test(u.pathname);
        } catch { valid = false; }
        links++; linked = true; linkedHeading ||= heading;
      }
      if (v.nodeName === "#text" && !linked) outside += (v as DefaultTreeAdapterMap["textNode"]).value;
      for (const child of kids(v)) visit(child, linked, heading, depth + 1);
    }
    visit(item);
    return valid && links > 0 && linkedHeading && /^[\s\d.,:/–—-]*$/.test(outside);
  });
}
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
export function extractSource(html: string, sourceUrl?: string): SourceSection[] {
  const suomi = sourceUrl !== undefined && new URL(sourceUrl).origin === "https://www.suomi.fi";
  if (Buffer.byteLength(html) > 2_000_000) throw Error("WEB_BYTES");
  let main: Node | undefined;
  function find(n: Node, d = 0) {
    if (d > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
    if (main) return;
    if (tag(n) === "main") {
      main = n;
      return;
    }
    for (const c of kids(n)) find(c, d + 1);
  }
  find(parse(html));
  if (!main) return [];
  const controls = new Map<string, string>();
  function collect(n: Node, d = 0) {
    if (d > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
    if (tag(n) === "button" && attr(n, "aria-controls"))
      for (const id of attr(n, "aria-controls")!.split(/\s+/))
        controls.set(
          id,
          clean(
            kids(n)
              .map((c) => plain(c))
              .join(" "),
          ),
        );
    for (const c of kids(n)) collect(c, d + 1);
  }
  collect(main);
  const sections: SourceSection[] = [];
  const headings = new Map<number, string>();
  let heading = "",
    parts: string[] = [],
    total = 0;
  const flush = () => {
    if (parts.length) {
      sections.push({ heading, text: parts.join("\n"), kind: "content" });
      parts = [];
      if (sections.length > 256) throw Error("SOURCE_EXTRACTION_LIMIT");
    }
  };
  const add = (s: string) => {
    s = s.trim();
    if (!s) return;
    if (
      /ignore.{0,30}instructions|system prompt|api.?key|password|salasana|lösenord|парол/iu.test(
        s,
      )
    )
      throw Error("SOURCE_UNTRUSTED_TEXT");
    // Count the exact serialized section bytes: one heading, line separators,
    // and the gap between sections. Repeating the heading per paragraph rejects
    // valid documents while omitting separator bytes can undercount others.
    total += Buffer.byteLength(s) + (parts.length
      ? 1
      : Buffer.byteLength(heading) + 1 + (sections.length ? 2 : 0));
    if (total > SOURCE_TEXT_BYTES) throw Error("SOURCE_EXTRACTION_LIMIT");
    parts.push(s);
  };
  function table(n: Node) {
    const caption = kids(n).find((c) => tag(c) === "caption");
    if (caption) add(clean(plain(caption)));
    const rows: Node[][] = [];
    function scan(v: Node) {
      if (ignored(v)) return;
      if (v !== n && tag(v) === "table") throw Error("SOURCE_TABLE_COMPLEX");
      if (tag(v) === "tr") {
        rows.push(kids(v).filter((c) => ["th", "td"].includes(tag(c))));
      }
      // Inspect cell descendants too: nested tables must never be flattened.
      for (const c of kids(v)) scan(c);
    }
    scan(n);
    if (!rows.length) return;
    const span = (cell: Node, name: string) => {
      const value = attr(cell, name) ?? "1";
      if (!/^[1-9][0-9]*$/.test(value)) throw Error("SOURCE_TABLE_COMPLEX");
      return Number(value);
    };
    if (rows.some(row => row.some(cell => span(cell, "rowspan") !== 1)))
      throw Error("SOURCE_TABLE_COMPLEX");
    if (rows.some(row => row.some(cell => span(cell, "colspan") !== 1))) {
      // A full-width group label occupies one entire row. Preserve it once, in order;
      // never treat it as a column value or expand it into multiple invented cells.
      const regular = rows.filter(row => row.length && row.every(cell => span(cell, "colspan") === 1));
      const width = regular[0]?.length;
      if (!width || width < 2 || width > 32 || regular.some(row => row.length !== width) ||
          rows.some(row => !(row.length === width && row.every(cell => span(cell, "colspan") === 1)) &&
            !(row.length === 1 && span(row[0], "colspan") === width)))
        throw Error("SOURCE_TABLE_COMPLEX");
      let headers: string[] | undefined;
      let regularSeen = false;
      for (const row of rows) {
        if (row.length === 1) { add(clean(plain(row[0]))); continue; }
        if (!regularSeen && row.every(cell => tag(cell) === "th")) {
          headers = row.map(cell => clean(plain(cell)));
          regularSeen = true;
          continue;
        }
        regularSeen = true;
        add(row.map((cell, i) => (headers ? headers[i] + ": " : "") + clean(plain(cell))).join(" | "));
      }
      return;
    }
    const headers = rows[0].every((c) => tag(c) === "th")
      ? rows.shift()!.map((c) => clean(plain(c)))
      : null;
    if (headers && rows.some((r) => r.length !== headers.length))
      throw Error("SOURCE_TABLE_COMPLEX");
    for (const row of rows)
      add(
        row
          .map((c, i) => (headers ? headers[i] + ": " : "") + clean(plain(c)))
          .join(" | "),
      );
  }
  function walk(n: Node, d = 0) {
    if (d > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
    const control = ["div", "section"].includes(tag(n))
      ? controls.get(attr(n, "id") ?? "")
      : undefined;
    if (ignored(n) && !control) return;
    const previousHeading = heading;
    const previousHeadings = new Map(headings);
    if (control) {
      flush();
      heading = [...headings.values(), control].join(" > ");
    }
    const t = tag(n);
    if (/^h[1-6]$/.test(t)) {
      flush();
      const level = Number(t.slice(1));
      for (const key of headings.keys()) if (key >= level) headings.delete(key);
      headings.set(level, clean(plain(n)));
      heading = [...headings.values()].join(" > ");
      if (Buffer.byteLength(heading) > 900) throw Error("SOURCE_HEADING_LIMIT");
      return;
    }
    if (t === "table") {
      flush();
      table(n);
      flush();
      return;
    }
    // Suomi.fi renders related-service previews as cards, not link-only lists.
    // Retain their provenance, but never present previews as this page's guidance.
    if (suomi && t === "ul" && (attr(n, "class") ?? "").split(/\s+/).includes("related-services-list")) {
      const items = kids(n).filter(c => tag(c) === "li");
      const isCard = (item: Node) => {
        let linkedHeading = false;
        const scan = (v: Node, inHeading = false, depth = 0) => {
          if (depth > 80) throw Error("SOURCE_EXTRACTION_LIMIT");
          const headingLink = inHeading || /^h[1-6]$/.test(tag(v));
          if (tag(v) === "a" && headingLink) {
            try {
              const u = new URL(attr(v, "href") ?? "", sourceUrl);
              linkedHeading ||= u.origin === "https://www.suomi.fi" && /^\/(palvelut|services|service)\/.+\/[a-f0-9-]{36}$/.test(u.pathname);
            } catch { /* Invalid links cannot establish a navigation card. */ }
          }
          for (const c of kids(v)) scan(c, headingLink, depth + 1);
        };
        scan(item);
        return linkedHeading;
      };
      if (!items.length || !items.every(isCard)) throw Error("SOURCE_NAVIGATION_LAYOUT");
      flush();
      const before = sections.length;
      add(plain(n).split("\n").map(clean).filter(Boolean).join("\n"));
      flush();
      if (sections.length > before) sections.at(-1)!.kind = "navigation";
      return;
    }
    // Keep link-only lists for provenance, but never index their labels as
    // instructions from the destination pages. Mixed prose and phone/email
    // links retain their original content classification.
    if (["ul", "ol"].includes(t) && (navigationList(n) || municipalPreviewList(n, sourceUrl))) {
      flush();
      const before = sections.length;
      add(plain(n).split("\n").map(clean).filter(Boolean).join("\n"));
      flush();
      if (sections.length > before) sections.at(-1)!.kind = "navigation";
      return;
    }
    if (["p", "ul", "ol", "dl", "blockquote", "pre"].includes(t)) {
      add(plain(n).split("\n").map(clean).filter(Boolean).join("\n"));
      return;
    }
    for (const c of kids(n)) walk(c, d + 1);
    if (control) {
      flush();
      headings.clear();
      for (const [level, value] of previousHeadings) headings.set(level, value);
      heading = previousHeading;
    }
  }
  walk(main);
  flush();
  return sections;
}
// Lossless text segmentation with a repeated heading; complete sections stay available for verification.
export function sourceChunks(sections: SourceSection[], byteLimit: 2800 | 1400 | 700 = 2800): string[] {
  if (![2800, 1400, 700].includes(byteLimit)) throw Error("SOURCE_CHUNK_BYTES");
  const chunks: string[] = [];
  for (const section of sections) {
    if (section.kind === "navigation") continue;
    const prefix = section.heading + "\n";
    const budget = byteLimit - Buffer.byteLength(prefix);
    if (budget < 100) throw Error("SOURCE_HEADING_LIMIT");
    let remaining = section.text;
    while (remaining) {
      let end = 0,
        size = 0;
      for (const char of remaining) {
        const b = Buffer.byteLength(char);
        if (size + b > budget) break;
        size += b;
        end += char.length;
      }
      if (end < remaining.length) {
        const boundary = remaining.lastIndexOf(" ", end - 1);
        const newline = remaining.lastIndexOf("\n", end - 1);
        const chosen = Math.max(boundary, newline);
        if (chosen > 0) end = chosen + 1;
      }
      const part = remaining.slice(0, end);
      if (!part) throw Error("SOURCE_CHUNK_LIMIT");
      chunks.push(prefix + part);
      remaining = remaining.slice(end);
      if (chunks.length > SOURCE_MAX_CHUNKS) throw Error("SOURCE_CHUNK_LIMIT");
    }
  }
  return chunks;
}
