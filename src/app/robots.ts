import type { MetadataRoute } from "next";

/** Lets search engines index the home page but not the API or the internal design gallery. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/design"] } };
}
