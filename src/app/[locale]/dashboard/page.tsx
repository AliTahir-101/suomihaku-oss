import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentIdentity } from "@/lib/auth";
import { SignOutButton } from "@/components/signin-form";
export default async function Dashboard() {
  const tr = await getTranslator();
  const routeLocale = await serverLocale();
  const user = await currentIdentity();
  if (!user) redirect(`/${routeLocale}/signin`);
  return (
    <section className="container secondary-page">
      <p className="eyebrow">{tr("ADMIN ACCOUNT")}</p>
      <h1>{tr("Your workspace.")}</h1>
      <p>
        {tr("Signed in as")} {user.email}
      </p>
      <div className="coming-panel">
        <h2>{tr("Administration workspace.")}</h2>
        <p>
          {tr(
            "Manage published data and background imports in the admin dashboard.",
          )}
        </p>
      </div>
      {user.admin && (
        <p>
          <Link className="text-link" href={`/${routeLocale}/admin`}>
            {tr("Open admin dashboard")}
          </Link>
        </p>
      )}
      <SignOutButton />
    </section>
  );
}
