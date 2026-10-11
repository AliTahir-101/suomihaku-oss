import Link from "next/link";
export function ServicePagination({
  page,
  count,
  href,
}: {
  page: number;
  count: number;
  href: (page: number) => string;
}) {
  const total = Math.max(1, Math.ceil(count / 20));
  const pages = [...new Set([1, page - 1, page, page + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  return (
    <nav className="service-pagination" aria-label="Service results pages">
      <p>
        {count === 0
          ? "No services to show"
          : "Page " +
            page.toLocaleString("en-GB") +
            " of " +
            total.toLocaleString("en-GB") +
            " · " +
            count.toLocaleString("en-GB") +
            " services"}
      </p>
      <div className="pagination-controls">
        {page > 1 ? (
          <Link
            href={href(Math.min(page - 1, total))}
            rel="prev"
            className="pagination-direction"
          >
            ← Previous<span className="sr-only"> page</span>
          </Link>
        ) : (
          <span className="pagination-direction" aria-disabled="true">
            ← Previous
          </span>
        )}
        <div className="pagination-numbers">
          {pages.map((p, i) => (
            <span key={p} className="pagination-item">
              {i > 0 && p - pages[i - 1] > 1 && (
                <span className="pagination-gap" aria-hidden="true">
                  …
                </span>
              )}
              {p === page ? (
                <span
                  aria-current="page"
                  aria-label={"Page " + p}
                  className="pagination-number"
                >
                  {p}
                </span>
              ) : (
                <Link
                  href={href(p)}
                  aria-label={"Go to page " + p}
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
            Next →<span className="sr-only"> page</span>
          </Link>
        ) : (
          <span className="pagination-direction" aria-disabled="true">
            Next →
          </span>
        )}
      </div>
    </nav>
  );
}
