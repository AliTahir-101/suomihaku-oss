"use client";
import { useState, type FormEvent } from "react";
import { useHydrated } from "./use-hydrated";
import { signIn, signOut } from "next-auth/react";
export function SignInForm() {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const result = await signIn("email", {
        email: data.get("email"),
        redirect: false,
        redirectTo: "/en/dashboard",
      });
      if (!result?.ok || result.error) throw new Error("Failed");
      window.location.assign("/en/signin/check-email");
    } catch {
      setError("We could not send a link. Please wait a little and try again.");
      setPending(false);
    }
  }
  return (
    <form
      className="account-form"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <label htmlFor="email">Email address</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
      />
      <button className="primary-button" disabled={!hydrated || pending}>
        {pending ? "Sending your link…" : "Email me a sign-in link"}
      </button>
      <p role="status">{error}</p>
    </form>
  );
}
export function SignOutButton() {
  const hydrated = useHydrated();
  const [error, setError] = useState("");
  return (
    <>
      <button
        className="primary-button"
        disabled={!hydrated}
        onClick={() => {
          void signOut({ redirectTo: "/en" }).catch(() =>
            setError("Could not sign out. Please try again."),
          );
        }}
      >
        Sign out
      </button>
      <p role="status">{error}</p>
    </>
  );
}
