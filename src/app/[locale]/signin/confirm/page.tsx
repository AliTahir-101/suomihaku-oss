import { ConfirmSignIn } from "@/components/confirm-signin";
export default function ConfirmPage() {
  return (
    <section className="container secondary-page">
      <h1>Confirm your sign-in.</h1>
      <p>Only continue if this is the account you want to use.</p>
      <ConfirmSignIn />
    </section>
  );
}
