import type { Metadata } from "next";
import { PhoneBotApp } from "@/components/PhoneBotApp";
import { getPublicConfig } from "@/lib/config";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Tells search engines this is a free web app
const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "PhoneBot",
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Home() {
  // Public runtime config (USSD code, demo flag, session length) is safe to hand to the client.
  const config = getPublicConfig();
  return (
    <>
      {/* Escaping "<" keeps the data from closing the script tag early */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <PhoneBotApp config={config} />
    </>
  );
}
