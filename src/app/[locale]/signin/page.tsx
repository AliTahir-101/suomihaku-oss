import { getTranslator, serverLocale } from "@/lib/i18n-server";
import { SignInForm } from "@/components/signin-form";
export default async function SignInPage() {
  const tr = await getTranslator();
  const locale = await serverLocale();
  const localTestEmail =
    process.env.APP_ENV === "local" &&
    (process.env.MAIL_MODE ?? "capture") === "capture"
      ? (process.env.ADMIN_EMAILS ?? "")
          .split(",")
          .map((value) => value.trim().toLowerCase())
          .find((value) => value.endsWith(".test"))
      : undefined;
  return (
    <section className="container secondary-page account-page">
      <p className="eyebrow">{tr("ADMIN ACCESS")}</p>
      <h1>{tr("Administrator sign-in.")}</h1>
      <p className="lead">
        {tr(
          "Sign-in is currently available only to authorised administrators.",
        )}
      </p>
      {localTestEmail && (
        <p className="muted" data-testid="local-signin-help">
          {tr(
            "Local preview: use {email}. Links are saved in the local inbox, not sent to your email.",
            { email: localTestEmail },
          )}{" "}
          <a href={`/${locale}/dev/mail`}>{tr("Open local inbox")}</a>
        </p>
      )}
      <SignInForm initialEmail={localTestEmail} />
      <p className="muted">
        {tr("Use your approved admin email. Links expire after 15 minutes.")}
      </p>
    </section>
  );
}
