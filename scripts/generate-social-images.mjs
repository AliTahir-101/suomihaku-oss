import { readFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";
const geometry = readFileSync("src/lib/brand.ts", "utf8")
  .split("`")[1]
  .replaceAll("var(--network-edge, #456e6a)", "#78a8a0")
  .replaceAll("currentColor", "#142e3d");
const labels = Object.fromEntries(
  ["en", "fi", "sv", "ru"].map((lang) => {
    const messages =
      lang === "en"
        ? {}
        : JSON.parse(readFileSync(`src/lib/messages/${lang}.json`, "utf8"));
    const tr = (key) => messages[key] ?? key;
    return [
      lang,
      [
        tr("Get to know Finland."),
        tr("Find your footing."),
        tr(
          "Explore Finland through official data and 30,000+ public services, explained in our own words with sources you can check.",
        ),
        tr("Explore Finland"),
      ],
    ];
  }),
);
const escape = (s) => s.replaceAll("&", "&amp;");
mkdirSync("public/social", { recursive: true });
for (const [lang, lines] of Object.entries(labels)) {
  const [first, second, description, button] = lines.map(escape);
  const words = description.split(" ");
  const wrapped = [""];
  for (const word of words) {
    const last = wrapped.length - 1;
    if ((wrapped[last] + " " + word).length > 59) wrapped.push(word);
    else wrapped[last] += (wrapped[last] ? " " : "") + word;
  }
  const descriptionSvg = wrapped
    .map((line, i) => `<tspan x="66" dy="${i ? 28 : 0}">${line}</tspan>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#deeded"/><stop offset="1" stop-color="#f1f5ef"/></linearGradient><clipPath id="scene"><rect x="838" y="64" width="298" height="502" rx="149"/></clipPath></defs>
 <rect width="1200" height="630" fill="#f7f8f6"/>
 <g transform="translate(62 55) scale(.68)">${geometry}</g>
 <text x="131" y="101" font-family="Arial, sans-serif" font-size="40" font-weight="700" fill="#142e3d">suomihaku<tspan fill="#396779">•</tspan></text>
 <text x="66" y="158" font-family="Arial, sans-serif" font-size="24" fill="#396779">Moi!</text>
 <text x="64" y="220" font-family="Georgia, serif" font-size="54" fill="#142e3d">${first}</text>
 <text x="64" y="298" font-family="Georgia, serif" font-size="44" font-style="italic" fill="#396779">${second}</text>
 <text x="66" y="354" font-family="Arial, sans-serif" font-size="22" fill="#526671">${descriptionSvg}</text>
 <rect x="64" y="436" width="${lang === "ru" ? 385 : 310}" height="62" rx="12" fill="#142e3d"/>
 <text x="88" y="475" font-family="Arial, sans-serif" font-size="23" font-weight="600" fill="#ffffff">${button}</text>
 <text x="66" y="566" font-family="Arial, sans-serif" font-size="22" fill="#526671">suomihaku.fi</text>
 <g clip-path="url(#scene)"><rect x="838" y="64" width="298" height="502" fill="url(#sky)"/>
 <circle cx="1052" cy="181" r="48" fill="#e8dcb3"/>
 <path d="M810 360 Q965 295 1170 357 L1170 590 H810Z" fill="#b3d1d4"/>
 <path d="M800 411 Q960 355 1158 431 L1158 590 H800Z" fill="#79a6af"/>
 <path d="M865 482 Q979 415 1136 478 L1144 499 Q975 462 870 506Z" fill="#426f68"/>
 <g fill="#284d49"><path d="M936 452V316L895 411H920L899 442Z"/><path d="M987 450V267L942 382H968L947 425Z"/><path d="M1040 458V332L1006 415H1021L1006 448Z"/></g>
 <path d="M872 536H1012M937 553H1090" stroke="#dae8e7" stroke-width="2" opacity=".7"/></g>
 <rect x="838" y="64" width="298" height="502" rx="149" fill="none" stroke="#dce4e5"/>
 </svg>`;
  await sharp(Buffer.from(svg))
    .png()
    .toFile(`public/social/suomihaku-${lang}-v2.png`);
}
