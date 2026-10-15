import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-metadata";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return {
    rules:
      String(process.env.APP_ENV) === "production"
        ? [
            {
              userAgent: "*",
              allow: "/",
              disallow: [
                "/api/",
                "/*/admin",
                "/*/dashboard",
                "/*/signin",
                "/*/dev",
                "/*/business",
                "/*/statistics/explore",
              ],
            },
            { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
          ]
        : { userAgent: "*", disallow: "/" },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
