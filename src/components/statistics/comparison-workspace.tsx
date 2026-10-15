"use client";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useTranslation } from "@/components/language-provider";
import {
  comparisonCsv,
  type ExportRow,
} from "@/lib/statistics/comparison-export";
const ToolsContext = createContext<ReactNode>(null);
export function ComparisonTools() {
  return useContext(ToolsContext);
}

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
export function ComparisonWorkspace({
  children,
  rows,
  title,
}: {
  children: ReactNode;
  rows: ExportRow[];
  title: string;
}) {
  const tr = useTranslation();
  const [economy, setEconomy] = useState<EconomyExportState | null>(null);
  const [message, setMessage] = useState("");
  const exportData = () => {
    if (!economy) return [];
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
    return exportRows;
  };
  const copy = async () => {
    if (!economy) return;
    try {
      await navigator.clipboard.writeText(
        `${title}\nSuomihaku — https://suomihaku.fi\nBlank values are not zero. See each row's period, status and source.\n\n${comparisonCsv(exportData()).replace(/^\uFEFF/, "")}`,
      );
      setMessage("Comparison values copied.");
    } catch {
      setMessage("Copy was blocked by your browser. Download the CSV instead.");
    }
  };
  const download = () => {
    if (!economy) return;
    try {
      const url = URL.createObjectURL(
        new Blob([comparisonCsv(exportData())], {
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
  const tools = (
    <section
      className="comparison-tools"
      aria-label={tr("Copy or download comparison")}
    >
      <div className="comparison-quick-actions">
        <button
          type="button"
          className="comparison-icon-action"
          disabled={!economy}
          aria-label={tr("Copy comparison values")}
          title={tr("Copy comparison values")}
          onClick={() => {
            void copy();
          }}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="8" y="8" width="12" height="13" rx="2" />
            <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
          </svg>
        </button>
        <button
          type="button"
          className="comparison-icon-action"
          disabled={!economy}
          aria-label={tr("Download selected data (CSV)")}
          title={tr("Download selected data (CSV)")}
          onClick={download}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" />
          </svg>
        </button>
      </div>
      <p role="status" className="comparison-note">
        {message
          ? tr(message)
          : !economy
            ? tr("Preparing comparison tools…")
            : ""}
      </p>
    </section>
  );
  return (
    <ExportContext.Provider value={setEconomy}>
      <ToolsContext.Provider value={tools}>{children}</ToolsContext.Provider>
    </ExportContext.Provider>
  );
}
