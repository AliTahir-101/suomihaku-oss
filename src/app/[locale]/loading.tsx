import { copy } from "@/lib/i18n";
export default function Loading() {
  return (
    <div className="container state-page" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{copy.loading}</p>
    </div>
  );
}
