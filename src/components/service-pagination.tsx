import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import Link from "next/link";
export async function ServicePagination({
  page,
  count,
  href,
}: {
  page: number;
  count: number;
  href: (page: number) => string;
}) {
  const tr = await getTranslator();
  const uiLocale = await serverLocale();
  const total = Math.max(1, Math.ceil(count / 20));
  const pages = [...new Set([1, page - 1, page, page + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  return (
    <nav
      className="service-pagination"
      aria-label={tr("Service results pages")}
    >
      <p>
        {count === 0
          ? tr("No services to show")
          : tr("Page ") +
            page.toLocaleString(uiLocale) +
            tr(" of ") +
            total.toLocaleString(uiLocale) +
            " · " +
            count.toLocaleString(uiLocale) +
            tr(" services")}
      </p>
      <div className="pagination-controls">
        {page > 1 ? (
          <Link
            href={href(Math.min(page - 1, total))}
            rel="prev"
            className="pagination-direction"
          >
            {tr("← Previous")}
            <span className="sr-only"> {tr("page")}</span>
          </Link>
        ) : (
          <span className="pagination-direction" aria-disabled="true">
            {tr("← Previous")}
          </span>
        )}
        <div className="pagination-numbers">
          {pages.map((p, i) => (
            <span key={p} className="pagination-item">
              {i > 0 && p - pages[i - 1] > 1 && (
                <span className="pagination-gap" aria-hidden="true">
                  …
                </span>
              )}{" "}
              {p === page ? (
                <span
                  aria-current="page"
                  aria-label={tr("Page ") + p}
                  className="pagination-number"
                >
                  {p}
                </span>
              ) : (
                <Link
                  href={href(p)}
                  aria-label={tr("Go to page ") + p}
                  className="pagination-number"
                >
                  {p}
                </Link>
              )}
            </span>
          ))}
        </div>
        {page < total ? (
          <Link
            href={href(page + 1)}
            rel="next"
            className="pagination-direction"
          >
            {tr("Next →")}
            <span className="sr-only"> {tr("page")}</span>
          </Link>
        ) : (
          <span className="pagination-direction" aria-disabled="true">
            {tr("Next →")}
          </span>
        )}
      </div>
    </nav>
  );
}
