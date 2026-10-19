import { writeFileSync } from "node:fs";
const paths = [
  "moving-to-finland-checklist",
  "nordic-citizens",
  "non-eu-citizens",
  "eu-citizens/registration-of-an-eu-citizens-right-of-residence",
];
const results = [];
for (const language of ["en", "fi", "sv", "ru"]) {
  for (const path of paths) {
    const url = `https://infofinland.fi/${language}/moving-to-finland/${path}`;
    const r = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const html = await r.text();
    const row = {
      url,
      status: r.status,
      title: html.match(/<title>([^<]*)<\/title>/)?.[1],
      checkedAt: new Date().toISOString(),
    };
    results.push(row);
    console.log(JSON.stringify(row));
  }
}
writeFileSync(
  "artifacts/brain-journey-sources.json",
  JSON.stringify(results, null, 2),
);
if (results.some((r) => r.status !== 200)) process.exitCode = 1;
