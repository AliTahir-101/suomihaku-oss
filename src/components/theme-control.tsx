"use client";
import { useTranslation } from "@/components/language-provider";

import { useSyncExternalStore } from "react";

const key = "suomihaku-theme-v1";
function valid(value: string | null | undefined) {
  return value === "light" || value === "dark" ? value : "system";
}
function snapshot() {
  return valid(document.documentElement.dataset.theme);
}
function subscribe(notify: () => void) {
  // Reconcile changes made by another tab between the early script and hydration.
  try {
    document.documentElement.dataset.theme = valid(localStorage.getItem(key));
  } catch {
    /* Keep the page-local choice if storage is unavailable. */
  }
  const storage = (event: StorageEvent) => {
    if (
      event.storageArea === localStorage &&
      (event.key === key || event.key === null)
    ) {
      document.documentElement.dataset.theme = valid(event.newValue);
      notify();
    }
  };
  window.addEventListener("storage", storage);
  window.addEventListener("suomihaku-theme", notify);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener("suomihaku-theme", notify);
  };
}
const subscribeHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
export function ThemeControl() {
  const tr = useTranslation();
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientReady,
    serverReady,
  );
  const theme = useSyncExternalStore(subscribe, snapshot, () => "system");
  const next =
    theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const label =
    tr("Appearance") +
    ": " +
    tr(theme) +
    ". " +
    tr("Switch to") +
    " " +
    tr(next) +
    ".";
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      data-preference={theme}
      disabled={!hydrated}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          if (next === "system") localStorage.removeItem(key);
          else localStorage.setItem(key, next);
        } catch {
          /* Current page still works without storage. */
        }
        window.dispatchEvent(new Event("suomihaku-theme"));
      }}
    >
      <svg
        className="theme-glyph"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <g className="theme-sun">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
        </g>
        <path
          className="theme-moon"
          d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"
        />
      </svg>
      {theme === "system" && (
        <span className="theme-auto" aria-hidden="true">
          A
        </span>
      )}
      <span className="theme-hint" role="tooltip">
        {theme === "system"
          ? tr("Following system")
          : theme === "light"
            ? tr("Light mode")
            : tr("Dark mode")}{" "}
        {tr("· Switch to")} {tr(next)}
      </span>
    </button>
  );
}
