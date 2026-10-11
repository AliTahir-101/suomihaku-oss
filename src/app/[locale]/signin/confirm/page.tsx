import { getTranslator } from "@/lib/i18n-server";
import { ConfirmSignIn } from "@/components/confirm-signin";
export default async function ConfirmPage() {
  const tr = await getTranslator();
  return (
    <section className="container secondary-page">
      <h1>{tr("Confirm your sign-in.")}</h1>
      <p>{tr("Only continue if this is the account you want to use.")}</p>
      <ConfirmSignIn />
    </section>
  );
}
