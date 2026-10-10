import Link from "next/link";
import { redirect } from "next/navigation";
import { currentIdentity } from "@/lib/auth";
import { SignOutButton } from "@/components/signin-form";
export default async function Dashboard() {
  const user = await currentIdentity();
  if (!user) redirect("/en/signin");
  return (
    <section className="container secondary-page">
      <p className="eyebrow">BUSINESS ACCOUNT</p>
      <h1>Your workspace.</h1>
      <p>Signed in as {user.email}</p>
      <div className="coming-panel">
        <h2>Your business starts here.</h2>
        <p>
          Your account is ready. Business profiles, listings and subscriptions
          will follow in a reviewed release. No payment is active.
        </p>
      </div>
      {user.admin && (
        <p>
          <Link className="text-link" href="/en/admin">
            Open admin dashboard
          </Link>
        </p>
      )}
      <SignOutButton />
    </section>
  );
}
