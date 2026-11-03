import { locales } from "@/lib/i18n";
import type { MetadataRoute } from "next";
import { publicPages, siteUrl } from "@/lib/site-metadata";

// Editorial hints for public page changes, not source polling intervals or
// promises of daily publication. Google ignores these optional fields.
const pageHints = {
  "/en/privacy": { changeFrequency: "yearly", priority: 0.4 },
  "/en/weather": { changeFrequency: "daily", priority: 0.8 },
  "/en/statistics/compare": { changeFrequency: "monthly", priority: 0.8 },
  "/en": { changeFrequency: "monthly", priority: 1 },
  "/en/statistics": { changeFrequency: "monthly", priority: 0.9 },
  "/en/statistics/origins": { changeFrequency: "monthly", priority: 0.8 },
  "/en/services": { changeFrequency: "weekly", priority: 0.9 },
  "/en/about": { changeFrequency: "yearly", priority: 0.4 },
} satisfies Record<
  keyof typeof publicPages,
  Pick<MetadataRoute.Sitemap[number], "changeFrequency" | "priority">
>;

export default function sitemap(): MetadataRoute.Sitemap {
  // Each page already publishes reciprocal hreflang links through pageMetadata.
  // Keep this URL list free of XHTML elements so browsers show their XML tree.
  return (Object.keys(publicPages) as Array<keyof typeof publicPages>)
    .filter((path) => path !== "/en/privacy")
    .flatMap((path) =>
      locales.map((locale) => ({
        url: siteUrl + path.replace(/^\/en/, "/" + locale),
        ...pageHints[path],
      })),
    );
}
