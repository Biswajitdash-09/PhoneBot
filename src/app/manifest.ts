import type { MetadataRoute } from "next";
import { designTokens } from "@/lib/design-tokens";

/** PWA manifest: installable, standalone, light canvas with the cobalt PhoneBot mark. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PhoneBot — AI over USSD",
    short_name: "PhoneBot",
    description:
      "Free AI chat in a USSD menu: ask questions, learn with quizzes, get business help and have fun.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: designTokens.color.bg,
    theme_color: designTokens.color.bg,
    categories: ["productivity", "education", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
