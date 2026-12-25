import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import "./globals.css";
import { designTokens } from "@/lib/design-tokens";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

// Self-hosted at build time, so the content security policy needs no font host
const hostGrotesk = Host_Grotesk({ subsets: ["latin"], variable: "--font-host" });

export const metadata: Metadata = {
  title: {
    default: "PhoneBot — AI over USSD",
    template: "%s · PhoneBot",
  },
  description:
    "Free AI chat in a USSD menu, in your browser: dial a code, pick a number and get a short answer. No account needed.",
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
