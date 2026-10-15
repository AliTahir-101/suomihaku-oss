"use client";
import { useTranslation } from "@/components/language-provider";

import { SearchableSelect } from "@/components/searchable-select";

import { useHydrated } from "./use-hydrated";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
export function JobControls({
  jobKey,
  sourceMode,
  enabled,
  intervalHours,
  revision,
}: {
  jobKey: string;
  sourceMode: "fixture" | "live";
  enabled: boolean;
  intervalHours: number;
  revision: number;
}) {
  const tr = useTranslation();
  const [mode, setMode] = useState(sourceMode);
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function submit(body: object) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, jobKey, sourceMode: mode }),
      });
      if (!response.ok) throw new Error(tr("Failed"));
      setMessage(
        "action" in body && body.action === "run"
          ? tr("Run queued. The background runner will process it.")
          : tr("Schedule saved."),
      );
      startTransition(() => router.refresh());
    } catch {
      setMessage(
        tr("Could not update this job. Reload the page and try again."),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="account-form">
      <form
        aria-busy={pending || refreshing}
        key={revision}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void submit({
            action: "schedule",
            enabled: data.get("enabled") === "on",
            intervalHours: Number(data.get("intervalHours")),
            revision,
          });
        }}
      >
        <label>
          <input name="enabled" type="checkbox" defaultChecked={enabled} />{" "}
          {tr("Enable automatic runs")}
        </label>
        {jobKey !== "statfin-population-validate" && jobKey !== "fmi-weather-history" && (
          <>
            <label htmlFor={jobKey + "-mode"}>{tr("Data source")}</label>
            <SearchableSelect
              id={jobKey + "-mode"}
              aria-label={tr("Import data source")}
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === "live" ? "live" : "fixture")
              }
            >
              <option value="fixture">
                {tr("Captured fixture (local testing)")}
              </option>
              <option value="live">
                {jobKey.startsWith("ptv-")
                  ? tr("Live Suomi.fi PTV")
                  : tr("Live Statistics Finland")}
              </option>
            </SearchableSelect>
          </>
        )}
        <label htmlFor={jobKey + "-frequency"}>{tr("Frequency")}</label>
        <SearchableSelect
          name="intervalHours"
          id={jobKey + "-frequency"}
          defaultValue={intervalHours}
        >
          <option value="24">{tr("Daily")}</option>
          {jobKey !== "fmi-weather-history" && <option value="168">{tr("Weekly")}</option>}
          {jobKey !== "fmi-weather-history" && <option value="720">{tr("Every 30 days")}</option>}
        </SearchableSelect>
        <button
          className="primary-button"
          disabled={!hydrated || pending || refreshing}
        >
          {tr("Save schedule")}
        </button>
      </form>
      <button
        className="primary-button"
        disabled={!hydrated || pending || refreshing}
        onClick={() => {
          void submit({ action: "run" });
        }}
      >
        {jobKey !== "statfin-population-validate"
          ? tr("Queue import now")
          : tr("Queue validation now")}
      </button>
      <button
        disabled={!hydrated}
        className="text-link"
        onClick={() => router.refresh()}
      >
        {tr("Refresh run status")}
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
