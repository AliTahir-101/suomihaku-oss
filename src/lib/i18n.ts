export const locales = ["en", "fi", "sv", "ru"] as const;
export type Locale = (typeof locales)[number];
export const localeNames: Record<Locale, string> = {
  en: "English",
  fi: "Suomi",
  sv: "Svenska",
  ru: "Русский",
};
export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}
// English source copy. Interface translations live in messages/{fi,sv,ru}.json.
export const copy = {
  brand: "suomihaku",
  tagline: "Get to know Finland. Find your footing.",
  nav: {
    search: "Search",
    services: "Find services",
    statistics: "Statistics",
    businesses: "Businesses",
  },
  preview: "Development preview",
  translation:
    "This language is being prepared. You're viewing the English preview.",
  search: {
    eyebrow: "Moi!",
    title: "Get to know Finland.",
    emphasis: "Find your footing.",
    intro:
      "Explore Finland through official data and 30,000+ public services, explained in our own words with sources you can check.",
    label: "What would you like to know about Finland?",
    placeholder: "For example, how do I register my right of residence?",
    pending: "Something helpful is brewing",
    note: "We’re working behind the scenes on a helpful way to ask about Finland. Search isn’t available yet, and questions aren’t sent or saved. In the meantime, explore the statistics and services.",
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
  footer: "Get to know Finland. Find your footing.",
  loading: "Loading this page…",
  error: "We couldn't load this page.",
  retry: "Try again",
  missing: "This page isn't here.",
};
