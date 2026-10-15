import { getTranslator } from "@/lib/i18n-server";
export async function PlaceSections({
  services = true,
}: {
  services?: boolean;
}) {
  const tr = await getTranslator();
  return (
    <nav className="place-sections" aria-label={tr("On this page")}>
      {[
        ["people-heading", "People & languages"],
        ["employment-heading", "Work and employment"],
        ["housing-heading", "Housing costs"],
        ...(services ? [["services-heading", "Services"]] : []),
      ].map(([id, label]) => (
        <a key={id} href={"#" + id}>
          {tr(label)}
        </a>
      ))}
    </nav>
  );
}
