import Link from "next/link";
import { copy } from "@/lib/i18n";
export default function NotFound() {
  return (
    <main className="container state-page">
      <p className="eyebrow">404</p>
      <h1>{copy.missing}</h1>
      <p>The link may have changed, or the page is still being built.</p>
      <Link className="text-link" href="/en">
        Back to Suomihaku →
      </Link>
    </main>
  );
}
