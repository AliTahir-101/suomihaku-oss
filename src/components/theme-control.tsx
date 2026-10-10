"use client";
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
    if (event.key === key || event.key === null) {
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
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientReady,
    serverReady,
  );
  const theme = useSyncExternalStore(subscribe, snapshot, () => "system");
  return (
    <label className="theme-control">
      Appearance
      <select
        disabled={!hydrated}
        value={theme}
        onChange={(event) => {
          const value = valid(event.target.value);
          document.documentElement.dataset.theme = value;
          try {
            localStorage.setItem(key, value);
          } catch {
            /* Current page still works without storage. */
          }
          window.dispatchEvent(new Event("suomihaku-theme"));
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
