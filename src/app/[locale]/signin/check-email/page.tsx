import { getTranslator } from "@/lib/i18n-server";
export default async function CheckEmail() {
  const tr = await getTranslator();
  return (
    <section className="container secondary-page">
      <h1>{tr("Check your email.")}</h1>
      <p>
        {tr(
          "Use the sign-in link to continue. If a link could be sent, it will arrive shortly. It expires after 15 minutes.",
        )}
      </p>
    </section>
  );
}
