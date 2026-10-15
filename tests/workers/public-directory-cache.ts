import { cachedStatistics } from "../../src/lib/statistics/public-cache";
import { cachedDirectory } from "../../src/lib/ptv/public-cache";
export default {
  async fetch() {
    const cache = await caches.open("directory-local-verification");
    const key = ["rehearsal", crypto.randomUUID()];
    let reads = 0;
    const outcomes: string[] = [];
    const options = {
      report: (e: { outcome: string }) => {
        outcomes.push(e.outcome);
      },
    };
    const load = async () => ({
      count: ++reads,
      services: [{ name: "Synthetic public service" }],
    });
    const first = await cachedDirectory(cache, key, load, Date.now(), options);
    const second = await cachedDirectory(cache, key, load, Date.now(), options);
    const next = await cachedDirectory(
      cache,
      [...key, "new-publication"],
      load,
      Date.now(),
      options,
    );
    let statisticsReads = 0;
    const statLoad = async () => ({
      value: "13.051234567891",
      reads: ++statisticsReads,
    });
    await cachedStatistics(key, statLoad);
    const statHit = await cachedStatistics(key, statLoad);
    await cachedStatistics([...key, "new-version"], statLoad);
    const passed =
      statisticsReads === 2 &&
      statHit.value === "13.051234567891" &&
      first.count === 1 &&
      second.count === 1 &&
      next.count === 2 &&
      reads === 2 &&
      outcomes.join(",") === "miss,hit,miss";
    return Response.json(
      {
        passed,
        statisticsReads,
        outcomes,
        reads,
        cacheHit: second.count === first.count,
        newPublication: next.count === 2,
      },
      { status: passed ? 200 : 500 },
    );
  },
};
