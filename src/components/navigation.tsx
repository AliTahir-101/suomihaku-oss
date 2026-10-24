"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { copy, localeNames, type Locale } from "@/lib/i18n";
import { useTranslation } from "./language-provider";
export function Navigation({ locale }: { locale: Locale }) {
  const tr = useTranslation();
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const suffix = pathname.split("/").slice(2).join("/");
  return (
    <>
      <nav aria-label={tr("Main navigation")} className="primary-nav">
        {Object.entries(copy.nav)
          .filter(([key]) => key !== "businesses")
          .map(([key, label]) => {
            const href = key === "search" ? `/${locale}` : `/${locale}/${key}`;
            return (
              <Link
                key={key}
                href={href}
                aria-current={
                  pathname === href ||
                  (key !== "search" && pathname.startsWith(href + "/"))
                    ? "page"
                    : undefined
                }
              >
                {tr(label)}
              </Link>
            );
          })}
      </nav>
      <nav aria-label={tr("Language")} className="languages">
        {(["fi", "en", "sv", "ru"] as const).map((value) => (
          <a
            key={value}
            href={`/${value}${suffix ? "/" + suffix : ""}`}
            lang={value}
            hrefLang={value}
            aria-label={localeNames[value]}
            title={localeNames[value]}
            aria-current={locale === value ? "page" : undefined}
            onClick={(event) => {
              const href =
                `/${value}${suffix ? "/" + suffix : ""}` +
                window.location.search +
                window.location.hash;
              document.cookie = `suomihaku-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
              event.currentTarget.href = href;
            }}
          >
            {value.toUpperCase()}
          </a>
        ))}
      </nav>
    </>
  );
}
