import type { Metadata } from "next";
import { DesignGallery } from "@/components/DesignGallery";

export const metadata: Metadata = {
  title: "Design QA",
  description: "Tokens, components and every PhoneBot USSD state in one gallery.",
  // An internal review page, so keep it out of search results
  robots: { index: false },
};

export default function DesignPage() {
  return <DesignGallery />;
}
