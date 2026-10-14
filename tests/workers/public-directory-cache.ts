import { cachedDirectory } from "../../src/lib/ptv/public-cache";
export default {
  async fetch() {
    const cache = await caches.open("directory-local-verification");
    const key = ["rehearsal", crypto.randomUUID()];
    let reads = 0;
    const load = async () => ({
      count: ++reads,
      services: [{ name: "Synthetic public service" }],
    });
    const first = await cachedDirectory(cache, key, load);
    const second = await cachedDirectory(cache, key, load);
    const next = await cachedDirectory(
      cache,
      [...key, "new-publication"],
      load,
    );
    const passed =
      first.count === 1 &&
      second.count === 1 &&
      next.count === 2 &&
      reads === 2;
    return Response.json(
      {
        passed,
        reads,
        cacheHit: second.count === first.count,
        newPublication: next.count === 2,
      },
      { status: passed ? 200 : 500 },
    );
  },
};
