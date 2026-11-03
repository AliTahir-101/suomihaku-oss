import { translator } from "./translate";
import { locales, type Locale } from "./i18n";
import type { Metadata } from "next";
export const siteUrl = "https://suomihaku.fi";
export const publicPages = {
  "/en/privacy": [
    "Privacy notice",
    "Personal data, cookies and AI interaction.",
  ],
  "/en/weather": ["Weather", "Forecasts, warnings and weather history"],
  "/en/statistics/compare": [
    "Compare municipalities",
    "Compare population, growth, age and language groups across two to four Finnish municipalities.",
  ],
  "/en": [
    "Get to know Finland. Find your footing.",
    "Explore Finland through official data and 30,000+ public services, explained in our own words with sources you can check.",
  ],
  "/en/statistics": [
    "Finnish cities and municipalities by population",
    "Compare population, age groups and registered mother tongues in Finnish municipalities, with Statistics Finland as the source and the year shown.",
  ],
  "/en/statistics/origins": [
    "Where people come from",
    "Explore moves from abroad during a selected year, or residents by country of birth at the end of that year.",
  ],
  "/en/services": [
    "Find help across Finland",
    "Find services, the organisations behind them and ways to get in touch. Browse by municipality or search by name.",
  ],
  "/en/about": [
    "Meet Suomihaku & our sources",
    "Meet Suomihaku, an independent project helping you explore life in Finland with visible sources and understandable information.",
  ],
} as const;
export function pageMetadata(
  path: keyof typeof publicPages,
  locale: Locale = "en",
): Metadata {
  const tr = translator(locale);
  const [title, description] = publicPages[path].map((text) => tr(text));
  const localizedPath = path.replace(/^\/en/, "/" + locale);
  return {
    title,
    description,
    robots: {
      index: String(process.env.APP_ENV) === "production",
      follow: String(process.env.APP_ENV) === "production",
    },
    alternates: {
      canonical: siteUrl + localizedPath,
      languages: {
        ...Object.fromEntries(
          locales.map((l) => [l, siteUrl + path.replace(/^\/en/, "/" + l)]),
        ),
        "x-default": siteUrl + path.replace(/^\/en/, "/fi"),
      },
    },
    openGraph: {
      title: title + " · Suomihaku",
      description,
      url: siteUrl + localizedPath,
      siteName: "Suomihaku",
      locale: { en: "en_GB", fi: "fi_FI", sv: "sv_FI", ru: "ru_RU" }[locale],
      type: "website",
      images: [
        {
          url: `${siteUrl}/social/suomihaku-${locale}-v2.png`,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: tr("Suomihaku — Get to know Finland. Find your footing."),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        {
          url: `${siteUrl}/social/suomihaku-${locale}-v2.png`,
          alt: tr("Suomihaku — Get to know Finland. Find your footing."),
        },
      ],
    },
  };
}
