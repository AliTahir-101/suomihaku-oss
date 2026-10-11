import { ExploreNavigation } from "./explore-navigation";
import Link from "next/link";
import { BrandIcon } from "./brand-icon";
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
              <BrandIcon />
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
          A little curiosity. A closer connection.
        </span>
      </div>
      {locale !== "en" && (
        <p className="translation-note container">{copy.translation}</p>
      )}
      <main id="main" tabIndex={-1}>
        <ExploreNavigation locale={locale}>{children}</ExploreNavigation>
      </main>
      <footer className="site-footer container">
        <div>
          <Link
            className="brand footer-brand"
            href={`/${locale}`}
            aria-label="Suomihaku home"
          >
            <span className="brand-mark" aria-hidden="true">
              <BrandIcon />
            </span>
            {copy.brand}
            <span className="brand-dot" aria-hidden="true">
              •
            </span>
          </Link>
          <p>{copy.footer}</p>
        </div>
        <div className="footer-meta">
          <Link href={`/${locale}/about`}>About & source principles</Link>
          <p>Independent project · Not a government service</p>
          <p className="business-interest-note">
            Have a business in Finland? Interested in future promotions or deal
            listings? Say hello at{" "}
            <a href="mailto:contributor@example.test">contributor@example.test</a>. Listings
            are not available yet.
          </p>
        </div>
      </footer>
      <nav aria-label="Page tools">
        <a className="back-to-top" href="#page-top" aria-label="Back to top">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5m-6 6 6-6 6 6" />
          </svg>
          <span className="back-to-top-label">Back to top</span>
        </a>
      </nav>
    </>
  );
}
