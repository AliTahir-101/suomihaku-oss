import { getTranslator } from "@/lib/i18n-server";
import { SignInForm } from "@/components/signin-form";
export default async function SignInPage() {
  const tr = await getTranslator();
  return (
    <section className="container secondary-page account-page">
      <p className="eyebrow">{tr("ADMIN ACCESS")}</p>
      <h1>{tr("Administrator sign-in.")}</h1>
      <p className="lead">
        {tr(
          "Sign-in is currently available only to authorised administrators.",
        )}
      </p>
      <SignInForm />
      <p className="muted">
        {tr("Use your approved admin email. Links expire after 15 minutes.")}
      </p>
    </section>
  );
}
