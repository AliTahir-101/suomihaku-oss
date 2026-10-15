"use client";
import { useTranslation } from "./language-provider";
const sections = [
  ["schedules", "Schedules"],
  ["addresses", "Provider addresses"],
  ["history", "Recent runs"],
  ["diagnostics", "Import checks"],
  ["snapshots", "Published population snapshots"],
] as const;
export function AdminNavigation() {
  const tr = useTranslation();
  return (
    <nav
      className="admin-navigation"
      aria-label={tr("Administration sections")}
    >
      {sections.map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          onClick={() => {
            const section = document.getElementById(id);
            if (section instanceof HTMLDetailsElement) section.open = true;
          }}
        >
          {tr(label)}
        </a>
      ))}
    </nav>
  );
}
