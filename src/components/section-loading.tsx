"use client";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@/components/language-provider";
/** Honest pending UI: decorative placeholders, with a single translated status. */
export function SectionLoading({
  kind = "statistics",
}: {
  kind?: "statistics" | "services" | "map";
}) {
  const tr = useTranslation();
  const query = useSearchParams();
  const plainQuery = new URLSearchParams(query.toString());
  plainQuery.set("plain", "1");
  return (
    <div
      className={"section-loading section-loading--" + kind}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <p className="loading-caption">
        {tr(
          kind === "services"
            ? "Finding services for you…"
            : "Bringing the figures together…",
        )}
      </p>
      <noscript>
        <p>
          <a href={"?" + plainQuery.toString()}>
            {tr("View this page without animations or JavaScript")}
          </a>
        </p>
      </noscript>
      <div aria-hidden="true">
        <div className="loading-controls">
          {(kind === "map" ? [] : [0, 1, 2]).map((i) => (
            <span className="loading-shape" key={i} />
          ))}
        </div>
        <div className="loading-panels">
          {Array.from(
            { length: kind === "map" ? 1 : kind === "services" ? 4 : 2 },
            (_, i) => (
              <div className="loading-panel" key={i}>
                <span className="loading-shape loading-heading" />
                <span className="loading-shape loading-line" />
                <span className="loading-shape loading-chart" />
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
