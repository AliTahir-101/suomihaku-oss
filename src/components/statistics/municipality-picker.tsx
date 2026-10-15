"use client";
import { useState } from "react";
import { SearchableSelect } from "@/components/searchable-select";
import { useTranslation } from "@/components/language-provider";
export function MunicipalityPicker({
  locale,
  selected = "KU091",
  places,
}: {
  locale: string;
  selected?: string;
  places: { code: string; name: string }[];
}) {
  const tr = useTranslation();
  const [code, setCode] = useState(selected);
  return (
    <form
      action={`/${locale}/municipalities`}
      method="get"
      className="municipality-picker"
    >
      <div>
        <label htmlFor="overview-place">{tr("Municipality")}</label>
        <SearchableSelect
          id="overview-place"
          name="area"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        >
          {places.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </SearchableSelect>
      </div>
      <button type="submit">{tr("Open overview")}</button>
    </form>
  );
}
