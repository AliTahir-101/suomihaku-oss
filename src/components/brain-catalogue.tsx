"use client";
import { useState } from "react";
import type { BrainLanguage } from "@/lib/brain/answer";
import type { CatalogueEntry } from "@/lib/brain/database-catalogue";
const copy = {
  en: [
    "Database catalogue",
    "Refresh catalogue",
    "Rebuild catalogue",
    "No data rows are copied. New fields need reviewed descriptions before AI use.",
    "Catalogue refreshed",
    "Could not refresh. Please try again.",
    "Inspect tables and columns",
    "Available tool context",
    "Excluded from AI retrieval",
  ],
  fi: [
    "Tietokantaluettelo",
    "Virkistä luettelo",
    "Luo luettelo uudelleen",
    "Tietorivejä ei kopioida. Uudet kentät tarvitsevat tarkistetut kuvaukset ennen tekoälykäyttöä.",
    "Luettelo virkistetty",
    "Virkistys epäonnistui. Yritä uudelleen.",
    "Tarkastele tauluja ja sarakkeita",
    "Työkalujen käytettävissä",
    "Ei tekoälyhaussa",
  ],
  sv: [
    "Databaskatalog",
    "Uppdatera katalogen",
    "Återskapa katalogen",
    "Inga datarader kopieras. Nya fält behöver granskade beskrivningar före AI-användning.",
    "Katalogen uppdaterad",
    "Kunde inte uppdatera. Försök igen.",
    "Visa tabeller och kolumner",
    "Tillgänglig verktygskontext",
    "Utesluten från AI-sökning",
  ],
  ru: [
    "Каталог базы данных",
    "Обновить каталог",
    "Пересоздать каталог",
    "Строки данных не копируются. Новым полям нужны проверенные описания для ИИ.",
    "Каталог обновлён",
    "Не удалось обновить. Попробуйте снова.",
    "Таблицы и столбцы",
    "Доступный контекст",
    "Исключено из поиска ИИ",
  ],
};
export function BrainCatalogue({ language }: { language: BrainLanguage }) {
  const c = copy[language];
  const [entries, setEntries] = useState<CatalogueEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh(mode: "refresh" | "rebuild") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/brain-catalogue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!response.ok) throw Error();
      const data = (await response.json()) as { entries: CatalogueEntry[] };
      setEntries(data.entries);
      setMessage(c[4]);
    } catch {
      setMessage(c[5]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel" style={{ marginTop: "1rem", padding: "1rem" }}>
      <h2>{c[0]}</h2>
      <p>{c[3]}</p>
      <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>
        <button
          className="button"
          disabled={busy}
          onClick={() => void refresh("refresh")}
        >
          {c[1]}
        </button>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => void refresh("rebuild")}
        >
          {c[2]}
        </button>
      </div>
      <p role="status">{message}</p>
      {entries.length > 0 && (
        <details>
          <summary>
            {c[6]} ({entries.filter((e) => e.column === null).length} /{" "}
            {entries.filter((e) => e.column !== null).length})
          </summary>
          <div style={{ maxHeight: "24rem", overflow: "auto" }}>
            {entries
              .filter((e) => e.column === null)
              .map((table) => (
                <details key={table.id}>
                  <summary>
                    {table.table} — {table.eligible ? c[7] : c[8]}
                  </summary>
                  <p>{table.description}</p>
                  {entries
                    .filter((e) => e.table === table.table && e.column !== null)
                    .map((e) => (
                      <p key={e.id}>
                        <strong>{e.column}</strong> — {e.description} (
                        {e.eligible ? c[7] : c[8]})
                      </p>
                    ))}
                </details>
              ))}
          </div>
        </details>
      )}
    </section>
  );
}
