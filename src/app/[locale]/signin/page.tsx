import { SignInForm } from "@/components/signin-form";
export default function SignInPage() {
  return (
    <section className="container secondary-page account-page">
      <p className="eyebrow">YOUR BUSINESS, CONNECTED</p>
      <h1>Welcome to Suomihaku.</h1>
      <p className="lead">
        Sign in with your email. Your first verified sign-in creates your
        account—no password needed.
      </p>
      <SignInForm />
      <p className="muted">
        One link, valid for 15 minutes. Creating an account does not subscribe
        you to a paid plan.
      </p>
    </section>
  );
}
