import { XMLParser, XMLValidator } from "fast-xml-parser";
import { gunzipSync } from "node:zlib";
import { lastmod } from "./policy";
export const PAGE_BYTES = 2_000_000;
export const SITEMAP_BYTES = 16_000_000;
export const SITEMAP_ENTRIES = 50_000;
const namespaces = [
  "",
  "http://www.sitemaps.org/schemas/sitemap/0.9",
  "https://www.sitemaps.org/schemas/sitemap/0.9",
];
export function decodeSitemap(bytes: Uint8Array, limit = PAGE_BYTES): string {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > SITEMAP_BYTES)
    throw Error("SITEMAP_SIZE");
  let b = Buffer.from(bytes);
  for (let i = 0; i < 2 && b[0] === 31 && b[1] === 139; i++)
    try { b = gunzipSync(b, { maxOutputLength: limit }); }
    catch (e) { throw Error(e && typeof e === "object" && "code" in e && e.code === "ERR_BUFFER_TOO_LARGE" ? "SITEMAP_SIZE" : "SITEMAP_ENCODING"); }
  if (b.length > limit || (b[0] === 31 && b[1] === 139))
    throw Error("SITEMAP_SIZE");
  return new TextDecoder("utf-8", { fatal: true }).decode(b);
}
type XmlNode = Record<string, unknown>;
export function parseSitemap(xml: string) {
  if (Buffer.byteLength(xml) > SITEMAP_BYTES || /<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("SITEMAP_XML");
  if (XMLValidator.validate(xml) !== true) throw Error("SITEMAP_XML");
  const tree = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    processEntities: true,
    trimValues: true,
    parseTagValue: false,
  }).parse(xml) as XmlNode[];
  const pending = tree.map((n) => ({ n, depth: 0 }));
  while (pending.length) {
    const { n, depth } = pending.pop()!;
    if (depth > 16) throw Error("SITEMAP_DEPTH");
    for (const value of Object.values(n)) {
      if (Array.isArray(value))
        for (const child of value) pending.push({ n: child, depth: depth + 1 });
    }
  }
  const root = tree.find((n) =>
    Object.keys(n).some((k) => !k.startsWith("?") && k !== ":@"),
  );
  if (!root) throw Error("SITEMAP_XML");
  const key = Object.keys(root).find((k) => k !== ":@")!;
  const [prefix, name] = key.includes(":") ? key.split(":") : ["", key];
  const attrs = root[":@"] as Record<string, string> | undefined;
  const namespace = attrs?.[prefix ? "@_xmlns:" + prefix : "@_xmlns"] ?? "";
  if (
    !namespaces.includes(namespace) ||
    !["urlset", "sitemapindex"].includes(name)
  )
    throw Error("SITEMAP_NAMESPACE");
  const binding = prefix ? "@_xmlns:" + prefix : "@_xmlns";
  const descendants = [...(root[key] as XmlNode[])];
  while (descendants.length) {
    const n = descendants.pop()!;
    const a = n[":@"] as Record<string, string> | undefined;
    if (a?.[binding] !== undefined && a[binding] !== namespace)
      throw Error("SITEMAP_NAMESPACE");
    for (const v of Object.values(n))
      if (Array.isArray(v)) descendants.push(...v);
  }
  const local = (n: string) =>
    n === (prefix ? prefix + ":" : "") + "url" ||
    n === (prefix ? prefix + ":" : "") + "sitemap";
  const entries = root[key] as XmlNode[];
  const result: { url: string; lastmod: Date | null }[] = [];
  for (const entry of entries) {
    const tag = Object.keys(entry).find(local);
    if (!tag) continue;
    const children = entry[tag] as XmlNode[];
    const field = (name: string) => {
      const k = (prefix ? prefix + ":" : "") + name;
      const node = children.find((c) => k in c)?.[k] as XmlNode[] | undefined;
      if (!node) return "";
      if (node.some((n) => Object.keys(n).some((p) => p !== "#text")))
        throw Error("SITEMAP_XML");
      return node
        .map((n) => String(n["#text"] ?? ""))
        .join("")
        .trim();
    };
    const url = field("loc");
    if (url.length > 1500) throw Error("SITEMAP_URL_LENGTH");
    if (url) result.push({ url, lastmod: lastmod(field("lastmod")) });
    if (result.length > SITEMAP_ENTRIES) throw Error("SITEMAP_ENTRY_LIMIT");
  }
  return {
    kind: name === "urlset" ? ("page" as const) : ("sitemap" as const),
    entries: result,
  };
}
