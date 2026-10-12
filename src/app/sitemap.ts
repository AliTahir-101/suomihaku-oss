import { locales } from "@/lib/i18n";
import type { MetadataRoute } from "next";
import { publicPages, siteUrl } from "@/lib/site-metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  // Each page already publishes reciprocal hreflang links through pageMetadata.
  // Keep this URL list free of XHTML elements so browsers show their XML tree.
  return Object.keys(publicPages).flatMap((path) =>
    locales.map((locale) => ({
      url: siteUrl + path.replace(/^\/en/, "/" + locale),
    })),
  );
}
