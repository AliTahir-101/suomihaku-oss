"use client";
import { useState, useEffect } from "react";
export function ConfirmSignIn() {
  const [details, setDetails] = useState<{
    email: string;
    token: string;
  } | null>(null);
  useEffect(() => {
    const values = new URLSearchParams(window.location.hash.slice(1));
    const email = values.get("email"),
      token = values.get("token");
    // Clear the bearer token from browser history before any navigation.
    history.replaceState(null, "", window.location.pathname);
    if (email && token) setDetails({ email, token });
  }, []);
  return details ? (
    <form className="account-form" action="/api/signin/confirm" method="post">
      <p>
        Continue as <strong>{details.email}</strong>.
      </p>
      <input type="hidden" name="email" value={details.email} />
      <input type="hidden" name="token" value={details.token} />
      <button className="primary-button">Confirm sign-in</button>
    </form>
  ) : (
    <p role="status">
      Open the link from your email to continue. If it is missing or expired,
      request a new link.
    </p>
  );
}
