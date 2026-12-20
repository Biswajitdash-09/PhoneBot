import type { Metadata } from "next";
import { DesignGallery } from "@/components/DesignGallery";

export const metadata: Metadata = {
  title: "Design QA",
  description: "Tokens, components and every PhoneBot USSD state in one gallery.",
};

export default function DesignPage() {
  return <DesignGallery />;
}
