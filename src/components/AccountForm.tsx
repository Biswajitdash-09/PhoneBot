"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { clearLocalSessions, setClearPending } from "@/lib/client/local-history";

const ERRORS: Record<string, string> = {
  email_taken: "An account with this email already exists. Sign in instead.",
  wrong_credentials: "The email or password is wrong.",
  wrong_password: "That password is wrong.",
  unavailable: "Accounts are temporarily unavailable. Try again shortly.",
  rate_limited: "Too many attempts. Wait 15 minutes and try again.",
  invalid_request: "Enter a valid email and a password of 8 characters or more.",
};

/** Sign-up, sign-in, sign-out and account deletion on one page. */
export function AccountForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { email?: string | null }) => setEmail(data.email ?? null))
      .catch(() => setEmail(null));
  }, []);

  const send = async (body: object) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as { ok: boolean; error?: string };
      if (data.ok) {
        // The browser's history copy belongs to whoever was here before, so drop it
        clearLocalSessions();
        setClearPending(false);
        router.push("/");
        return;
      }
      setError(ERRORS[data.error ?? ""] ?? "Something went wrong. Try again.");
    } catch {
      setError("No connection. Check your network and try again.");
    }
    setBusy(false);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send({ action: mode, email: form.get("email"), password: form.get("password") });
  };

  // Wait until we know who is signed in, so the wrong form never flashes
  if (email === undefined) {
    return (
      <main className="status-page">
        <p className="section-lead">Loading your account…</p>
      </main>
    );
  }

  if (email) {
    return (
      <main className="status-page">
        <h1 className="section-title">Your account</h1>
        <p className="section-lead">Signed in as {email}. Your call history is saved to this account.</p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void send({ action: "signout" })}>
          Sign out
        </button>
        <Link className="btn btn-ghost" href="/">
          Go to the phone
        </Link>
        <form
          className="account-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send({ action: "delete", password: new FormData(event.currentTarget).get("password") });
          }}
        >
          <label className="account-field">
            Password, to delete your account and call history
            <input className="account-input" type="password" name="password" autoComplete="current-password" minLength={8} required />
          </label>
          <p className="account-error" role="alert">
            {error}
          </p>
          <button type="submit" className="btn btn-secondary" disabled={busy}>
            Delete account
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="status-page">
      <h1 className="section-title">{mode === "signin" ? "Sign in to PhoneBot" : "Create your account"}</h1>
      <form className="account-form" onSubmit={submit}>
        <label className="account-field">
          Email
          <input className="account-input" type="email" name="email" autoComplete="email" required />
        </label>
        <label className="account-field">
          Password
          <input
            className="account-input"
            type="password"
            name="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={8}
            maxLength={128}
            required
          />
        </label>
        <p className="account-error" role="alert">
          {error}
        </p>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {mode === "signin" ? "Sign in" : "Sign up"}
        </button>
      </form>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError("");
        }}
      >
        {mode === "signin" ? "Create an account" : "I already have an account"}
      </button>
      <Link className="btn btn-ghost" href="/">
        Continue without an account
      </Link>
      <Link className="account-note" href="/privacy">
        How your data is handled
      </Link>
    </main>
  );
}
