"use client";
import { copy } from "@/lib/i18n";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="container state-page" role="alert">
      <h1>{copy.error}</h1>
      <p>Please try again. If the problem continues, return later.</p>
      <button className="primary-button" onClick={reset}>
        {copy.retry}
      </button>
    </section>
  );
}
