"use client";
import { SearchableSelect } from "@/components/searchable-select";

import { useHydrated } from "./use-hydrated";
import { useState } from "react";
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
  const [mode, setMode] = useState(sourceMode);
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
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
      if (!response.ok) throw new Error("Failed");
      setMessage(
        "action" in body && body.action === "run"
          ? "Run queued. The background runner will process it."
          : "Schedule saved.",
      );
      router.refresh();
    } catch {
      setMessage("Could not update this job. Reload the page and try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="account-form">
      <form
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
          Enable automatic runs
        </label>
        {jobKey !== "statfin-population-validate" && (
          <label>
            Data source
            <SearchableSelect
              aria-label="Import data source"
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === "live" ? "live" : "fixture")
              }
            >
              <option value="fixture">Captured fixture (local testing)</option>
              <option value="live">
                {jobKey.startsWith("ptv-")
                  ? "Live Suomi.fi PTV"
                  : "Live Statistics Finland"}
              </option>
            </SearchableSelect>
          </label>
        )}
        <label htmlFor={jobKey + "-frequency"}>Frequency</label>
        <SearchableSelect
          name="intervalHours"
          id={jobKey + "-frequency"}
          defaultValue={intervalHours}
        >
          <option value="24">Daily</option>
          <option value="168">Weekly</option>
          <option value="720">Every 30 days</option>
        </SearchableSelect>
        <button className="primary-button" disabled={!hydrated || pending}>
          Save schedule
        </button>
      </form>
      <button
        className="primary-button"
        disabled={!hydrated || pending}
        onClick={() => {
          void submit({ action: "run" });
        }}
      >
        {jobKey !== "statfin-population-validate"
          ? "Queue import now"
          : "Queue validation now"}
      </button>
      <button
        disabled={!hydrated}
        className="text-link"
        onClick={() => router.refresh()}
      >
        Refresh run status
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
