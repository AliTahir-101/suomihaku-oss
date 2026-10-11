import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-metadata";
// Review together with root metadata when the public launch is approved.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
