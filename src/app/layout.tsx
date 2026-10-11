import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { themeBootstrap } from "@/lib/theme";
export const metadata: Metadata = {
  title: {
    default: "Suomihaku — Life in Finland, a little clearer",
    template: "%s · Suomihaku",
  },
  description:
    "An independent project for reliable guidance, understandable statistics and local businesses in Finland.",
  icons: { icon: { url: "/suomihaku-icon.svg", type: "image/svg+xml", sizes: "any" } },
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  // All three route locales intentionally use English until translations are reviewed.
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
