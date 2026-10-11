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
      <header id="page-top" tabIndex={-1} className="site-header">
        <div className="container header-inner">
          <Link
            href={`/${locale}`}
            className="brand"
            aria-label="Suomihaku home"
          >
            <span className="brand-mark" aria-hidden="true">
              {/* Shared vector also serves as the browser icon. */}
              <img src="/suomihaku-icon.svg" width="40" height="40" alt="" />
            </span>
            {copy.brand}
            <span className="brand-dot" aria-hidden="true">
              •
            </span>
          </Link>
          <Navigation locale={locale} />
          <ThemeControl />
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
          <a className="back-to-top" href="#page-top">
            Back to top <span aria-hidden="true">↑</span>
          </a>
          <Link href={`/${locale}/about`}>About & source principles</Link>
          <p>Independent project · Not a government service</p>
        </div>
      </footer>
    </>
  );
}
