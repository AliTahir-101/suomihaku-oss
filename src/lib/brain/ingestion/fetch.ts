import { municipalPageSelection } from "./municipal-sources";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { ingestUrl, type IngestSource } from "./policy";
import { decodeSitemap, PAGE_BYTES, SITEMAP_BYTES } from "./sitemap";
import { robotsPolicy } from "../web-robots";
export type Fetched = {
  url: string;
  status: number;
  body: string;
  etag: string | null;
  modified: string | null;
};
export function publicAddress(address: string) {
  if (isIP(address) === 6)
    return (
      /^[23][0-9a-f]{3}:/i.test(address) && !/^2001:(?:db8|0):/i.test(address)
    );
  if (isIP(address) !== 4) return false;
  const [a, b] = address.split(".").map(Number);
  return (
    a > 0 &&
    a < 224 &&
    ![10, 127, 169, 172, 192].includes(a) &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 198 && (b === 18 || b === 19 || b === 51)) &&
    !(a === 203 && b === 0)
  );
}
// Local runner only. DNS is resolved once, checked, then pinned for the TLS connection.
export async function safeSourceGet(
  source: IngestSource,
  value: string,
  kind: "robots" | "sitemap" | "page",
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<Fetched> {
  const byteLimit = kind === "sitemap" ? SITEMAP_BYTES : PAGE_BYTES;
  let target = ingestUrl(value, source, kind);
  for (let hop = 0; hop < 3; hop++) {
    if (kind === "page" && municipalPageSelection(target)?.outcome === "review") throw Error("INGEST_PAGE_SCOPE");
    const u = new URL(target);
    const addresses = await lookup(u.hostname, { all: true });
    if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
      throw Error("INGEST_NETWORK");
    signal.throwIfAborted();
    const pinned = addresses[0];
    const response = await new Promise<{
      status: number;
      headers: import("node:http").IncomingHttpHeaders;
      bytes: Uint8Array;
    }>((resolve, reject) => {
      const req = request(
        u,
        {
          method: "GET",
          signal,
          family: pinned.family,
          lookup: ((_h, _o, cb) =>
            cb(null, pinned.address, pinned.family)) as LookupFunction,
          headers: {
            "User-Agent": "SuomihakuBot",
            Accept:
              kind === "page"
                ? "text/html"
                : "application/xml, text/xml, text/plain, application/gzip",
            "Accept-Encoding": "gzip, identity",
            ...headers,
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          let bytes = 0;
          res.on("data", (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > byteLimit) {
              res.destroy(Error("INGEST_SIZE"));
              return;
            }
            chunks.push(chunk);
          });
          res.on("error", reject);
          res.on("end", () =>
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              bytes: Buffer.concat(chunks),
            }),
          );
        },
      );
      req.on("error", reject);
      req.end();
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.headers.location || hop === 2)
        throw Error("INGEST_REDIRECT");
      try {
        target = ingestUrl(new URL(response.headers.location, target).href, source, kind);
      } catch { throw Error("INGEST_REDIRECT_SCOPE"); }
      if (kind !== "robots") {
        const robots = await readRobots(source, new URL(target).origin, signal);
        const delay = checkRobots(robots, target);
        const { reserveCrawl } = await import("../web-crawl-spacing");
        await reserveCrawl(new URL(target).origin, delay, signal);
      }
      continue;
    }
    if (
      response.headers["cf-mitigated"] === "challenge" ||
      /noai|nosnippet/i.test(String(response.headers["x-robots-tag"] ?? ""))
    )
      throw Error("INGEST_POLICY");
    const body =
      response.status === 304 ? "" : decodeSitemap(response.bytes, byteLimit);
    if (
      kind === "page" &&
      response.status === 200 &&
      !String(response.headers["content-type"]).includes("text/html")
    )
      throw Error("INGEST_CONTENT");
    return {
      url: target,
      status: response.status,
      body,
      etag:
        typeof response.headers.etag === "string"
          ? response.headers.etag
          : null,
      modified:
        typeof response.headers["last-modified"] === "string"
          ? response.headers["last-modified"]
          : null,
    };
  }
  throw Error("INGEST_REDIRECT");
}
export type SourceGet = typeof safeSourceGet;
export async function readRobots(
  source: IngestSource,
  origin: string,
  signal: AbortSignal,
  get: SourceGet = safeSourceGet,
) {
  const r = await get(source, origin + "/robots.txt", "robots", {}, signal);
  if (r.status === 404) return "";
  if (r.status !== 200 || r.body.length > 64000) throw Error("INGEST_ROBOTS");
  return r.body;
}
export function checkRobots(body: string, url: string) {
  const u = new URL(url),
    policy = robotsPolicy(body, u.pathname + u.search);
  if (!policy.allowed) throw Error("INGEST_ROBOTS_DENIED");
  // Never shorten a publisher's crawl delay. Long delays are visible blocked work.
  if (policy.delayMs > 10000) throw Error("WEB_CRAWL_DELAY_TOO_LONG");
  return Math.max(1000, policy.delayMs);
}
