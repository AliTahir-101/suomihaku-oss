import { locales } from "@/lib/i18n";
import type { MetadataRoute } from "next";
import { publicPages, siteUrl } from "@/lib/site-metadata";
export default function sitemap(): MetadataRoute.Sitemap {
  return Object.keys(publicPages).flatMap((path) =>
    locales.map((locale) => ({
      url: siteUrl + path.replace(/^\/en/, "/" + locale),
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [l, siteUrl + path.replace(/^\/en/, "/" + l)]),
        ),
      },
    })),
  );
}
