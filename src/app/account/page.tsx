import type { Metadata } from "next";
import { AccountForm } from "@/components/AccountForm";

export const metadata: Metadata = {
  title: "Your account",
  // Nothing here is useful in search results
  robots: { index: false },
};

export default function AccountPage() {
  return <AccountForm />;
}
