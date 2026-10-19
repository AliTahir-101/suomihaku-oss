import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  // Keep the local framework badge from covering full-height chat controls.
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  async redirects() {
    // Stable public aliases only: never rewrite unknown paths, APIs or assets.
    return [
      "",
      "/about",
      "/statistics",
      "/statistics/origins",
      "/statistics/compare",
      "/services",
      "/weather",
    ].map((path) => ({
      source: path || "/",
      destination: "/fi" + path,
      permanent: true,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            // Client navigation retains the initial document policy. Location remains
            // opt-in: only Weather near me calls the browser geolocation API.
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};
export default config;
