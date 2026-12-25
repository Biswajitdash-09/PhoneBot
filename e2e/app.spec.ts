import { expect, test } from "@playwright/test";
import { trackErrors } from "./helpers";

test("health, sessions and manifest endpoints respond", async ({ request }) => {
  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  const healthBody = (await health.json()) as { ok: boolean; demo: boolean; db: string; models: number };
  expect(healthBody.ok).toBe(true);
  expect(healthBody.demo).toBe(true);
  expect(typeof healthBody.db).toBe("string");
  expect(healthBody.models).toBeGreaterThan(0);

  const sessions = await request.get("/api/sessions");
  expect(sessions.ok()).toBe(true);
  const sessionsBody = (await sessions.json()) as { ok: boolean; sessions: unknown[] };
  expect(sessionsBody.ok).toBe(true);
  expect(Array.isArray(sessionsBody.sessions)).toBe(true);

  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  const manifestBody = (await manifest.json()) as {
    name: string;
    short_name: string;
    display: string;
    start_url: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  expect(manifestBody.name).toContain("PhoneBot");
  expect(manifestBody.short_name).toBe("PhoneBot");
  expect(manifestBody.display).toBe("standalone");
  expect(manifestBody.start_url).toBe("/");
  expect(manifestBody.icons.length).toBeGreaterThanOrEqual(3);
  for (const icon of manifestBody.icons) {
    const iconResponse = await request.get(icon.src);
    expect(iconResponse.ok(), icon.src).toBe(true);
  }

  const sw = await request.get("/sw.js");
  expect(sw.ok()).toBe(true);
  expect(await sw.text()).toContain("phonebot-v1");
});

test("design QA gallery renders every section and the three live frames", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/design");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("PhoneBot component gallery");
  await expect(page.locator("iframe")).toHaveCount(3);
  await expect(page.locator(".qa-swatch").first()).toBeVisible();
  await expect(page.getByText("Design definition of done")).toBeVisible();
  expect(errors).toEqual([]);
});

test("sign up, sign out and sign back in", async ({ page }) => {
  // A fresh address each run, because the dev server keeps accounts between runs
  const email = `user-${Date.now()}@example.test`;
  const fill = async () => {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("test-password-1");
  };
  await page.goto("/account");
  await page.getByRole("button", { name: "Create an account" }).click();
  await fill();
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.waitForURL("/");

  await page.goto("/account");
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("/");

  await page.goto("/account");
  await fill();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("/");

  // Deleting the account also stops the test from leaving users behind
  await page.goto("/account");
  await page.getByLabel("Password").fill("test-password-1");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.waitForURL("/");
});
