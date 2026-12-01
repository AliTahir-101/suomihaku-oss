import { fetchOfficialPage } from "../src/workers/brain-fetch";
import { officialSearchPassages } from "../src/lib/brain/official-search-content";
void fetchOfficialPage(
  "https://www.kela.fi/kela-card",
  AbortSignal.timeout(10000),
).then((p) =>
  console.log(
    officialSearchPassages(p.html, true)
      .filter((t) => /apply|application|moving to|move to/i.test(t))
      .slice(-12),
  ),
);
