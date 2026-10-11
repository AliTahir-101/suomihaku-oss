import Link from "next/link";
import { ThemeControl } from "./theme-control";
import type { ReactNode } from "react";
import { Navigation } from "./navigation";
import { copy, type Locale } from "@/lib/i18n";
export function Shell({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <Link
            href={`/${locale}`}
            className="brand"
            aria-label="Suomihaku home"
          >
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 34 36" width="34" height="36" focusable="false">
                <text
                  x="7"
                  y="28"
                  fill="currentColor"
                  fontFamily="Georgia, serif"
                  fontSize="32"
                  fontWeight="700"
                >
                  s
                </text>
                <circle
                  cx="16"
                  cy="23"
                  r="3.3"
                  fill="#142e3d"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
                <path
                  d="M18.5 25.5L22 29"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <circle cx="27" cy="28" r="1.5" fill="currentColor" />
              </svg>
            </span>
            {copy.brand}
            <span className="brand-dot" aria-hidden="true">
              •
            </span>
          </Link>
          <Navigation locale={locale} />
        </div>
      </header>
      <div
        className="preview-bar"
        role="region"
        aria-label="Development preview"
      >
        <span className="status-dot" aria-hidden="true" />
        <span>{copy.preview}</span>
        <span className="preview-detail">
          A foundation for something useful.
        </span>
      </div>
      {locale !== "en" && (
        <p className="translation-note container">{copy.translation}</p>
      )}
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer container">
        <div>
          <Link className="brand footer-brand" href={`/${locale}`}>
            {copy.brand}
            <span className="brand-dot" aria-hidden="true">
              •
            </span>
          </Link>
          <p>{copy.footer}</p>
        </div>
        <div className="footer-meta">
          <ThemeControl />
          <Link href={`/${locale}/about`}>About & source principles</Link>
          <p>Independent project · Not a government service</p>
        </div>
      </footer>
    </>
  );
}
