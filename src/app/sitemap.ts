import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** The pages search engines should find. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, priority: 1 }, { url: `${SITE_URL}/privacy`, priority: 0.3 }];
}
