import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Lets search engines index the home page but not the API or the internal design gallery. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/design"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
