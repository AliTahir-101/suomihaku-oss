import { getTranslator, serverLocale } from "@/lib/i18n-server";
import Link from "next/link";
import { copy } from "@/lib/i18n";
export default async function NotFound() {
  const tr = await getTranslator();
  return (
    <main className="container state-page">
      <p className="eyebrow">404</p>
      <h1>{tr(copy.missing)}</h1>
      <p>
        {tr("The link may have changed, or the page is still being built.")}
      </p>
      <Link className="text-link" href={`/${await serverLocale()}`}>
        {tr("Back to Suomihaku →")}
      </Link>
    </main>
  );
}
