"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { copy, locales, localeNames, type Locale } from "@/lib/i18n";
export function Navigation({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const suffix = pathname.split("/").slice(2).join("/");
  return (
    <>
      <nav aria-label="Main navigation" className="primary-nav">
        {Object.entries(copy.nav)
          .filter(([key]) => key !== "businesses")
          .map(([key, label]) => {
            const href = key === "search" ? `/${locale}` : `/${locale}/${key}`;
            return (
              <Link
                key={key}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
              </Link>
            );
          })}
      </nav>
      <nav aria-label="Language" className="languages">
        {locales.map((value) =>
          value !== "en" ? (
            <span
              className="unavailable-language"
              key={value}
              tabIndex={0}
              aria-disabled="true"
              aria-label={localeNames[value] + " — Not yet available"}
            >
              {value.toUpperCase()}
              <span role="tooltip">Not yet available</span>
            </span>
          ) : (
            <Link
              key={value}
              href={`/${value}${suffix ? "/" + suffix : ""}`}
              aria-label={
                localeNames[value] +
                (value === "en" ? "" : " — English preview")
              }
              aria-current={locale === value ? "page" : undefined}
            >
              {value.toUpperCase()}
            </Link>
          ),
        )}
      </nav>
    </>
  );
}
