import { fetchOfficialPage } from "../src/workers/brain-fetch";
import { veroPassages } from "../src/lib/brain/vero-content";
void fetchOfficialPage(
  "https://www.kela.fi/kela-card",
  AbortSignal.timeout(10000),
).then((p) =>
  console.log(
    veroPassages(p.html, true)
      .filter((t) => /apply|application|moving to|move to/i.test(t))
      .slice(-12),
  ),
);
