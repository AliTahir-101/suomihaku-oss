"use client";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import Link from "next/link";
import { useLocale, useTranslation } from "@/components/language-provider";
import {
  comparisonCsv,
  type ExportRow,
} from "@/lib/statistics/comparison-export";
import {
  readSavedComparisons,
  safeComparisonQuery,
  savedComparisonKey,
  savedComparisonLimit,
} from "@/lib/statistics/saved-comparisons";
export type EconomyExportState = {
  rows: ExportRow[];
  filters: { employment: string; rooms: string; quarter: string };
  failed?: boolean;
};
const ExportContext = createContext<Dispatch<
  SetStateAction<EconomyExportState | null>
> | null>(null);
export function useEconomyExport(state: EconomyExportState) {
  const register = useContext(ExportContext);
  useEffect(() => {
    register?.(state);
    return () => register?.(null);
  }, [register, state]);
}
export function EconomyExportUnavailable() {
  const state = useMemo(
    () => ({
      rows: [],
      filters: { employment: "", rooms: "", quarter: "" },
      failed: true,
    }),
    [],
  );
  useEconomyExport(state);
  return null;
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("suomihaku-saved-comparisons", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("suomihaku-saved-comparisons", callback);
  };
}
function snapshot() {
  try {
    return localStorage.getItem(savedComparisonKey);
  } catch {
    return null;
  }
}
export function ComparisonWorkspace({
  children,
  rows,
  query,
  title,
}: {
  children: ReactNode;
  rows: ExportRow[];
  query: string;
  title: string;
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const [economy, setEconomy] = useState<EconomyExportState | null>(null);
  const [name, setName] = useState(title.slice(0, 80));
  const [message, setMessage] = useState("");
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const saved = useMemo(() => readSavedComparisons(raw), [raw]);
  const write = (next: typeof saved) => {
    try {
      localStorage.setItem(savedComparisonKey, JSON.stringify(next));
      window.dispatchEvent(new Event("suomihaku-saved-comparisons"));
      return true;
    } catch {
      setMessage(
        "Your browser could not save this comparison. Check its storage settings.",
      );
      return false;
    }
  };
  const save = () => {
    const q = new URLSearchParams(query);
    if (economy)
      for (const [key, value] of Object.entries(economy.filters))
        if (value) q.set(key, value);
    const normalized = safeComparisonQuery(q.toString());
    if (!normalized || !name.trim()) return;
    // Re-read at the action boundary so another tab's recent changes are retained.
    const current = readSavedComparisons(snapshot());
    const exists = current.some((s) => s.query === normalized);
    if (!exists && current.length >= savedComparisonLimit) {
      setMessage("You can save up to 10 comparisons. Remove one to make room.");
      return;
    }
    const next = [
      {
        name: name.trim(),
        query: normalized,
        savedAt: new Date().toISOString(),
      },
      ...current.filter((s) => s.query !== normalized),
    ];
    if (write(next)) setMessage("Comparison saved on this device.");
  };
  const download = () => {
    if (!economy) return;
    const exportRows = [...rows, ...economy.rows];
    if (economy.failed)
      exportRows.push({
        section: "employment_and_housing",
        municipality_code: "",
        municipality: "",
        period: "",
        measure: "section_unavailable",
        value: null,
        unit: "",
        status: "unavailable",
        classification: "",
        source: "",
        source_updated: "",
        snapshot: "",
        data_mode: "unknown",
        note: "Employment and housing could not be loaded. This file contains partial comparison results.",
      });
    try {
      const url = URL.createObjectURL(
        new Blob([comparisonCsv(exportRows)], {
          type: "text/csv;charset=utf-8",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `suomihaku-comparison-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(
        "CSV downloaded. Blank values are not zero; check the status and period columns.",
      );
    } catch {
      setMessage("The download could not be created. Please try again.");
    }
  };
  return (
    <ExportContext.Provider value={setEconomy}>
      <section
        className="comparison-tools"
        aria-label={tr("Save or download comparison")}
      >
        <details className="comparison-tools-menu">
          <summary className="comparison-tools-trigger">
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" />
            </svg>
            {tr("Save & export")}
          </summary>
          <div className="comparison-tools-panel">
            <details>
              <summary>
                {tr("Saved comparisons")} ({saved.length}/10)
              </summary>
              <p className="comparison-note">
                {tr(
                  "Saved only in this browser. Saves your applied choices, not a frozen copy of the data. Clearing browser data removes them.",
                )}
              </p>
              <div className="comparison-save-form">
                <label>
                  {tr("Comparison name")}
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={80}
                  />
                </label>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!name.trim() || !economy}
                  onClick={save}
                >
                  {tr("Save comparison")}
                </button>
              </div>
              {!saved.length && (
                <p className="comparison-note">
                  {tr("No saved comparisons yet.")}
                </p>
              )}
              <ul className="saved-comparison-list">
                {saved.map((s) => (
                  <li key={s.query}>
                    <Link
                      prefetch={false}
                      href={`/${locale}/statistics/compare?${s.query}`}
                    >
                      {s.name}
                    </Link>
                    <button
                      type="button"
                      aria-label={tr("Remove {name}", { name: s.name })}
                      onClick={() => {
                        if (
                          write(
                            readSavedComparisons(snapshot()).filter(
                              (x) => x.query !== s.query,
                            ),
                          )
                        )
                          setMessage("Saved comparison removed.");
                      }}
                    >
                      {tr("Remove")}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
            <button
              type="button"
              className="primary-button comparison-download"
              disabled={!economy}
              onClick={download}
            >
              {tr("Download selected data (CSV)")}
            </button>
            <details className="comparison-export-details">
              <summary>{tr("What is included in the CSV?")}</summary>
              <p className="comparison-note">
                {tr(
                  "Includes all applied comparison results, employment trend years and the selected housing quarter and flat size, including sections below. CSV column names are in English; dates, sources and missing-value statuses are included.",
                )}
              </p>
            </details>
            {economy?.failed && (
              <p role="status">
                {tr(
                  "Employment and housing could not be loaded. The CSV will clearly mark this section as unavailable.",
                )}
              </p>
            )}
            <p role="status" className="comparison-note">
              {message
                ? tr(message)
                : !economy
                  ? tr("Preparing comparison tools…")
                  : ""}
            </p>
          </div>
        </details>
      </section>
      {children}
    </ExportContext.Provider>
  );
}
