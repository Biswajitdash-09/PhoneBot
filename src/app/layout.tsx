import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import "./globals.css";
import { designTokens } from "@/lib/design-tokens";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

// Self-hosted at build time, so the content security policy needs no font host
const hostGrotesk = Host_Grotesk({ subsets: ["latin"], variable: "--font-host" });

export const metadata: Metadata = {
  // Turns relative image and canonical paths into full links
  metadataBase: new URL(SITE_URL),
  title: {
    default: "PhoneBot: free AI chat in a USSD menu",
    template: "%s · PhoneBot",
  },
  description: SITE_DESCRIPTION,
  // How a shared link looks; the picture comes from opengraph-image.tsx
  openGraph: { type: "website", siteName: "PhoneBot", locale: "en" },
  twitter: { card: "summary_large_image" },
  applicationName: "PhoneBot",
  appleWebApp: {
    capable: true,
    title: "PhoneBot",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: designTokens.color.bg,
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={hostGrotesk.variable}>
      <body>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
