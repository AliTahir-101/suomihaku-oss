"use client";
import { useTranslation } from "@/components/language-provider";

import { copy } from "@/lib/i18n";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const tr = useTranslation();
  return (
    <section className="container state-page" role="alert">
      <h1>{tr(copy.error)}</h1>
      <p>{tr("Please try again. If the problem continues, return later.")}</p>
      <button className="primary-button" onClick={reset}>
        {tr(copy.retry)}
      </button>
    </section>
  );
}
