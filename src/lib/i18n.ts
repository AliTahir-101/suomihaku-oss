export const locales = ["en", "fi", "sv"] as const;
export type Locale = (typeof locales)[number];
export const localeNames: Record<Locale, string> = {
  en: "English",
  fi: "Suomi",
  sv: "Svenska",
};
export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}
// Finnish and Swedish routes deliberately use marked English fallback until native review.
export const copy = {
  brand: "suomihaku",
  tagline: "A clearer way to life in Finland.",
  nav: { search: "Search", statistics: "Statistics", businesses: "Businesses" },
  preview: "Development preview",
  translation:
    "This language is being prepared. You're viewing the English preview.",
  search: {
    eyebrow: "FOR EVERYONE WHO CALLS FINLAND HOME",
    title: "Life in Finland.",
    emphasis: "A little clearer.",
    intro:
      "A place to find reliable guidance, understand the numbers, and discover local businesses. Built around the questions that matter to you.",
    label: "What would you like to know about Finland?",
    placeholder: "For example, how do I register my right of residence?",
    pending: "Search is being built",
    note: "Questions aren't sent or saved in this preview. Verified answers are coming in a later release.",
    topics: [
      "Moving to Finland",
      "Work & study",
      "Everyday life",
      "Family & wellbeing",
    ],
  },
  trust: {
    eyebrow: "CLARITY STARTS WITH THE SOURCE",
    title: "Know where your information comes from.",
    intro:
      "Our planned answers will keep these categories separate. An official source still needs to be relevant and up to date.",
    cards: [
      {
        name: "Government & public services",
        tag: "Official",
        text: "Public authorities and official service information. Clear links back to the original source.",
        className: "official",
      },
      {
        name: "Independent perspectives",
        tag: "Unofficial",
        text: "Community and other independent information, explicitly labelled and kept distinct from official guidance.",
        className: "independent",
      },
      {
        name: "Local business visibility",
        tag: "Sponsored",
        text: "Business promotions will be clearly marked. Paying for visibility will never buy authority in an answer.",
        className: "sponsored",
      },
    ],
  },
  statistics: {
    eyebrow: "FINLAND, IN CONTEXT",
    title: "Understand the numbers.",
    intro:
      "Explore the story behind Finnish statistics, with the source, period and unit always in view.",
    pending: "Our first statistics dashboard is on its way.",
    body: "We're starting with one carefully verified dataset from Statistics Finland. No sample numbers are presented as live data.",
  },
  businesses: {
    eyebrow: "DISCOVER YOUR COMMUNITY",
    title: "Good things, close to home.",
    intro:
      "A future home for local businesses, useful services and clearly labelled offers across Finland.",
    pending: "Business listings are coming in a later release.",
    body: "Business owners will be able to manage their own listings. Sign-in, subscriptions and publishing aren't available yet.",
  },
  about: {
    eyebrow: "BUILT ON TRANSPARENCY",
    title: "Useful information. Visible sources.",
    intro:
      "Suomihaku is an independent project for people living in or moving to Finland. We are not a government service.",
  },
  footer: "Independent by design. Built for life in Finland.",
  loading: "Loading this page…",
  error: "We couldn't load this page.",
  retry: "Try again",
  missing: "This page isn't here.",
};
