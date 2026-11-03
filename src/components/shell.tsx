import { getTranslator } from "@/lib/i18n-server";
import { ExploreNavigation } from "./explore-navigation";
import Link from "next/link";
import { BrandIcon } from "./brand-icon";
import { BackToTop } from "./back-to-top";
import { ThemeControl } from "./theme-control";
import type { ReactNode } from "react";
import { Navigation } from "./navigation";
import { copy, type Locale } from "@/lib/i18n";
export async function Shell({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const tr = await getTranslator();
  return (
    <div className="site-shell">
      <a href="#main" className="skip-link">
        {tr("Skip to content")}
      </a>
      <header id="page-top" tabIndex={-1} className="site-header">
        <div className="container header-inner">
          <Link
            href={`/${locale}`}
            className="brand"
            aria-label={tr("Suomihaku home")}
          >
            <span className="brand-mark" aria-hidden="true">
              <BrandIcon />
            </span>
            {tr(copy.brand)}
            <span className="brand-dot" aria-hidden="true">
              •
            </span>
            <span className="brand-beta" aria-label={tr("Beta version")}>{tr("Beta")}</span>
          </Link>
          <Navigation locale={locale} />
          <ThemeControl />
        </div>
      </header>
      {String(process.env.APP_ENV) !== "production" && (
        <div
          className="preview-bar"
          role="region"
          aria-label={tr("Development preview")}
        >
          <span className="status-dot" aria-hidden="true" />
          <span>{tr(copy.preview)}</span>
          <span className="preview-detail">
            {tr("A little curiosity. A closer connection.")}
          </span>
        </div>
      )}
      <main id="main" tabIndex={-1}>
        <ExploreNavigation
          locale={locale}
          showWeatherPreview={process.env.APP_ENV === "local"}
          showWeather={process.env.WEATHER_ENABLED === "true"}
        >
          {children}
        </ExploreNavigation>
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <Link
              className="brand footer-brand"
              href={`/${locale}`}
              aria-label={tr("Suomihaku home")}
            >
              <span className="brand-mark" aria-hidden="true">
                <BrandIcon />
              </span>
              {tr(copy.brand)}
              <span className="brand-dot" aria-hidden="true">
                •
              </span>
            </Link>
            <p>{tr(copy.footer)}</p>
          </div>
          <div className="footer-meta">
            <Link href={`/${locale}/privacy`}>{tr("Privacy notice")}</Link>
            <Link href={`/${locale}/about`}>
              {tr("About & source principles")}
            </Link>
            <p>{tr("Independent project · Not a government service")}</p>
            <p className="business-interest-note">
              {tr("Have a business? Contact")}{" "}
              <a href="mailto:contributor@example.test">{tr("contributor@example.test")}</a>{" "}
              {tr("about future promotions and deal listings.")}
            </p>
          </div>
        </div>
        <p className="footer-credit">
          <span>
            © {new Date().getUTCFullYear()} {tr(copy.brand)}
          </span>
          {" · "}
          <span aria-hidden="true">{tr("Made with ♥ by")}</span>
          <span className="sr-only">{tr("Made with love by")}</span>{" "}
          <a href="https://nextgenfolks.com">{tr("NextGenFolks")}</a>
        </p>
      </footer>
      <BackToTop><nav aria-label={tr("Page tools")}>
        <a
          className="back-to-top"
          href="#page-top"
          aria-label={tr("Back to top")}
        >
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
          <span className="back-to-top-label">{tr("Back to top")}</span>
        </a>
      </nav></BackToTop>
    </div>
  );
}
