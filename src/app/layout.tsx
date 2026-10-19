import { headers } from "next/headers";
import { getTranslator, serverLocale } from "@/lib/i18n-server";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { themeBootstrap } from "@/lib/theme";
export async function generateMetadata(): Promise<Metadata> {
  const tr = await getTranslator();
  return {
    metadataBase: new URL("https://suomihaku.fi"),
    applicationName: "Suomihaku",
    title: {
      default: tr("Suomihaku — Get to know Finland. Find your footing."),
      template: "%s · Suomihaku",
    },
    description: tr(
      "Explore Finland through official data and 30,000+ public services, explained in our own words with sources you can check.",
    ),
    icons: {
      icon: { url: "/suomihaku-icon.svg", type: "image/svg+xml", sizes: "any" },
    },
    robots: { index: false, follow: false },
  };
}
export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await serverLocale();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: themeBootstrap }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
