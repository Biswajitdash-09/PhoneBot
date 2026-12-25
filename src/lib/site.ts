/** Public address of the site, used for canonical links, sharing tags and the sitemap. */
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

// An explicit setting wins, then the address Vercel gives the project
export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")
).replace(/\/$/, "");

export const SITE_DESCRIPTION =
  "Free AI chat in a USSD menu, in your browser: dial a code, pick a number and get a short answer. No account needed.";
