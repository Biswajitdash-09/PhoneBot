import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy",
  alternates: { canonical: "/privacy" },
  description: "What PhoneBot stores, where it goes and how to delete it.",
};

/** Plain description of what the code actually stores and sends. */
export default function PrivacyPage() {
  return (
    <main className="doc-page">
      <h1 className="section-title">Privacy at PhoneBot</h1>
      <h2>What we store</h2>
      <p>Your calls and the messages in them, so you can reopen them. They expire automatically.</p>
      <p>If you create an account: your email address and a salted hash of your password, never the password itself.</p>
      <p>To limit abuse we keep a short-lived hash of your network address.</p>
      <h2>Where your questions go</h2>
      <p>
        What you type is sent to OpenRouter and the AI model provider it picks. Free models may log or train on it, so do
        not type anything private.
      </p>
      <h2>Cookies</h2>
      <p>One cookie tells your browser apart from others, and one keeps you signed in. There are no advertising cookies.</p>
      <h2>Deleting your data</h2>
      <p>
        Clear your call history from the recents list, or delete your account and its history on the{" "}
        <Link href="/account">account page</Link>.
      </p>
      <Link className="btn btn-primary" href="/">
        Go to the phone
      </Link>
    </main>
  );
}
