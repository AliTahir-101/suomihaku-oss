import { SignInForm } from "@/components/signin-form";
export default function SignInPage() {
  return (
    <section className="container secondary-page account-page">
      <p className="eyebrow">ADMIN ACCESS</p>
      <h1>Administrator sign-in.</h1>
      <p className="lead">
        Sign-in is currently available only to authorised administrators.
      </p>
      <SignInForm />
      <p className="muted">
        Use your approved admin email. Links expire after 15 minutes.
      </p>
    </section>
  );
}
