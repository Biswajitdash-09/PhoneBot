import type { Metadata, Viewport } from "next";
import "./globals.css";
import { designTokens } from "@/lib/design-tokens";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

export const metadata: Metadata = {
  title: {
    default: "PhoneBot — AI over USSD",
    template: "%s · PhoneBot",
  },
  description:
    "PhoneBot brings free AI to any phone over USSD: ask questions, learn something, get business help and have fun without an app or data plan.",
  applicationName: "PhoneBot",
  appleWebApp: {
    capable: true,
    title: "PhoneBot",
    statusBarStyle: "black-translucent",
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
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
