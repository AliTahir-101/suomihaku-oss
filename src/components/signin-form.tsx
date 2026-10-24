"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { useState, type FormEvent } from "react";
import { useHydrated } from "./use-hydrated";
import { signIn, signOut } from "next-auth/react";
export function SignInForm({ initialEmail }: { initialEmail?: string }) {
  const tr = useTranslation();
  const locale = useLocale();
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const data = new FormData(event.currentTarget);
    document.cookie = `suomihaku-language=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    try {
      const result = await signIn("email", {
        email: data.get("email"),
        redirect: false,
        redirectTo: `/${locale}/dashboard`,
      });
      if (result?.status === 403) {
        setError(
          tr(
            "This address is not approved for administrator sign-in. Use your approved admin email.",
          ),
        );
        setPending(false);
        return;
      }
      if (result?.status === 429) {
        setError(
          tr(
            "Too many sign-in requests. Please wait before requesting another link.",
          ),
        );
        setPending(false);
        return;
      }
      if (!result?.ok || result.error) throw new Error(tr("Failed"));
      window.location.assign(`/${locale}/signin/check-email`);
    } catch {
      setError(
        tr("We could not send a link. Please wait a little and try again."),
      );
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
      <label htmlFor="email">{tr("Email address")}</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={initialEmail}
        required
        maxLength={254}
      />
      <button className="primary-button" disabled={!hydrated || pending}>
        {pending ? tr("Sending your link…") : tr("Email me a sign-in link")}
      </button>
      <p role="status">{error}</p>
    </form>
  );
}
export function SignOutButton() {
  const tr = useTranslation();
  const locale = useLocale();
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button
        className="primary-button"
        type="button"
        disabled={!hydrated || pending}
        onClick={() => {
          setPending(true);
          setError("");
          void signOut({ redirectTo: `/${locale}` }).catch(() => {
            setError(tr("Could not sign out. Please try again."));
            setPending(false);
          });
        }}
      >
        {tr("Sign out")}
      </button>
      <p role="status">{error}</p>
    </>
  );
}
