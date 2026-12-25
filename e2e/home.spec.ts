import { expect, test } from "@playwright/test";
import { chooseOption, dial, sendText, trackErrors } from "./helpers";

test.describe("USSD call flow", () => {
  test("dials the code, shows the main menu, and cancels cleanly", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await dial(page);

    const dialog = page.getByRole("dialog", { name: "PhoneBot USSD session" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("ussd-text")).toContainText("Your AI companion.");
    const options = dialog.getByRole("group", { name: "Options" }).getByRole("button");
    await expect(options).toHaveCount(4);
    await expect(options.nth(0)).toContainText("Ask PhoneBot anything");
    await expect(options.nth(3)).toContainText("Entertainment");
    await expect(dialog.locator(".countdown-ring")).toBeVisible();

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("call-button")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("streams an answer, pages with 1. More, and returns to the main menu with 9", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await dial(page);

    await chooseOption(page, "Ask PhoneBot anything");
    await expect(page.getByTestId("ussd-text")).toContainText("Type your question.");
    await sendText(page, "What is photosynthesis?");

    // The overlay minimum passes, then live tokens stream into the dialog before the final page.
    await expect(page.getByTestId("ussd-loading")).toBeVisible();
    await expect(page.getByTestId("ussd-stream")).toBeVisible();
    await expect(page.getByTestId("ussd-stream")).toContainText("Photosynthesis");
    await expect(page.getByTestId("ussd-text")).toContainText("Photosynthesis is how plants make food.");
    await expect(page.locator(".ussd-meta")).toContainText("Page 1 of 2");
    await expect(page.locator(".ussd-option").first()).toContainText("More");

    // 1. More serves the next buffered page without another model call.
    await chooseOption(page, "More");
    await expect(page.getByTestId("ussd-text")).toContainText("Chlorophyll");
    await expect(page.locator(".ussd-meta")).toContainText("Page 2 of 2");
    await expect(page.locator(".ussd-option").first()).toContainText("Ask another question");

    // 9 goes back to the main menu.
    await chooseOption(page, "Main menu");
    await expect(page.getByTestId("ussd-text")).toContainText("Welcome to PhoneBot!");
    expect(errors).toEqual([]);
  });

  test("runs a non-streamed quiz, marks the correct answer, and offers a follow-up", async ({
    page,
  }) => {
    await page.goto("/");
    await dial(page);

    await chooseOption(page, "Learn something");
    await expect(page.getByTestId("ussd-text")).toContainText("Learn Something");
    await chooseOption(page, "Take a short quiz");
    await expect(page.getByTestId("ussd-text")).toContainText("Short quiz");
    await sendText(page, "football");

    // Quiz generation shows the overlay, never the token stream.
    await expect(page.getByTestId("ussd-loading")).toBeVisible();
    await expect(page.getByTestId("ussd-text")).toContainText("Quiz (football)");
    const choices = page.getByRole("group", { name: "Answer choices" }).getByRole("button");
    await expect(choices).toHaveCount(3);
    await expect(page.getByTestId("ussd-stream")).toBeHidden();

    // Pick the right answer row (C) Eleven for the demo football quiz) and submit it.
    await choices.filter({ hasText: "Eleven" }).click();
    await expect(page.locator(".ussd-input")).toHaveValue("C");
    await page.locator(".ussd-btn-send").click();

    await expect(page.locator(".ussd-meta-label")).toContainText("Correct");
    await expect(page.getByTestId("ussd-text")).toContainText("eleven players");
    await expect(page.locator(".ussd-option").first()).toContainText("Ask follow-up");
  });

  test("exits with 0 and OK, then lists the call in Recents", async ({ page }) => {
    await page.goto("/");
    await dial(page);

    await chooseOption(page, "Business assistant");
    await expect(page.getByTestId("ussd-text")).toContainText("Business Assistant");
    await sendText(page, "pricing a product");
    await expect(page.getByTestId("ussd-stream")).toBeVisible();
    await expect(page.getByTestId("ussd-text")).toContainText("Price equals costs");

    await chooseOption(page, "Exit");
    await expect(page.getByTestId("ussd-text")).toContainText("Call ended");
    await page.getByTestId("call-layer").getByRole("button", { name: "OK" }).click();
    await expect(page.getByRole("dialog", { name: "PhoneBot USSD session" })).toBeHidden();

    // Recents refresh after the call ends; opening one shows the saved transcript.
    const recents = page.locator("#recents");
    const item = recents.locator(".recents-item").first();
    await expect(item).toContainText("pricing a product");
    await item.click();
    const overlay = page.getByTestId("history-overlay");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("pricing a product");
    await overlay.getByRole("button", { name: "Close" }).click();
    await expect(overlay).toBeHidden();
  });

  test("keeps keyboard focus inside the USSD dialog and restores it on cancel", async ({ page }) => {
    await page.goto("/");
    await dial(page);
    const dialog = page.getByRole("dialog", { name: "PhoneBot USSD session" });
    await expect(dialog).toBeVisible();

    // Tab and Shift+Tab must cycle inside the modal instead of reaching the page behind it.
    for (let index = 0; index < 10; index += 1) {
      await page.keyboard.press(index % 2 === 0 ? "Tab" : "Shift+Tab");
      const inside = await page.evaluate(() =>
        Boolean(document.activeElement?.closest(".ussd-dialog")),
      );
      expect(inside).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("call-button")).toBeFocused();
  });

  test("offers an offline demo that streams answers and saves the call to Recents", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await context.setOffline(true);
    await page.getByTestId("call-button").click();

    await expect(page.getByTestId("ussd-text")).toContainText("No network");
    await page.locator(".ussd-option").filter({ hasText: "Run offline demo" }).click();
    await page.getByTestId("call-layer").getByRole("button", { name: "OK" }).click();
    await expect(page.getByTestId("ussd-text")).toContainText("Welcome to PhoneBot!");

    await chooseOption(page, "Ask PhoneBot anything");
    await sendText(page, "What is photosynthesis?");
    await expect(page.getByTestId("ussd-stream")).toBeVisible();
    await expect(page.getByTestId("ussd-text")).toContainText("Photosynthesis is how plants make food.");

    // Closing an offline call mirrors it into local history so Recents still works without a server.
    await chooseOption(page, "Exit");
    await expect(page.getByTestId("ussd-text")).toContainText("Call ended");
    await page.getByTestId("call-layer").getByRole("button", { name: "OK" }).click();
    const item = page.locator("#recents .recents-item").first();
    await expect(item).toContainText("What is photosynthesis?");
    await item.click();
    const overlay = page.getByTestId("history-overlay");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Photosynthesis is how plants make food.");
    await page.keyboard.press("Escape");
    await expect(overlay).toBeHidden();
    await context.setOffline(false);
  });
});

// Regressions for bugs found in the site audit
test.describe("audit regressions", () => {
  test("history opened during a call keeps keyboard focus", async ({ page }) => {
    await page.goto("/");
    // One finished call gives Recents something to open
    await dial(page);
    await page.keyboard.press("Escape");
    const item = page.locator("#recents .recents-item").first();
    await expect(item).toBeVisible();

    await dial(page);
    await item.click();
    const overlay = page.getByTestId("history-overlay");
    await expect(overlay).toContainText("Welcome to PhoneBot");

    // Tab must move to the overlay's second button, not be dragged back by the call dialog under it
    await expect(overlay.getByRole("button", { name: "Back to dialer" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(overlay.locator(".btn-secondary")).toBeFocused();
  });

  test("a clear made while the server is unreachable is applied later", async ({ page }) => {
    await page.goto("/");
    await dial(page);
    await page.keyboard.press("Escape");
    const items = page.locator("#recents .recents-item");
    await expect(items.first()).toBeVisible();

    // Block only the delete, as a dropped connection would
    await page.route("**/api/sessions", (route) =>
      route.request().method() === "DELETE" ? route.abort() : route.continue(),
    );
    await page.getByRole("button", { name: "Clear history" }).click();
    await expect(items).toHaveCount(0);
    await page.unroute("**/api/sessions");

    // The refresh after reload retries the delete, then lists what the server still has
    const listed = page.waitForResponse(
      (response) => response.url().endsWith("/api/sessions") && response.request().method() === "GET",
    );
    await page.reload();
    await listed;
    await expect(items).toHaveCount(0);
  });

  test("a shortcut pressed on a finished call starts a new one", async ({ page }) => {
    await page.goto("/");
    await dial(page);
    await sendText(page, "0");
    await expect(page.getByTestId("ussd-text")).toContainText("Call ended");

    // Without a fresh dial the shortcut's keys land on the dead "Call ended" screen
    await page.locator(".hero-shortcut", { hasText: "Ask anything" }).click();
    await expect(page.getByTestId("ussd-text")).toContainText("Photosynthesis");
  });

  test("the offline demo starts after the server fails to dial", async ({ page }) => {
    await page.goto("/");
    // A server error that carries no screen of its own
    await page.route("**/api/ussd", (route) =>
      route.fulfill({ status: 500, json: { ok: false, error: "internal_error" } }),
    );
    await page.getByTestId("call-button").click();
    // This screen ends with OK, so pick the option and confirm with that button
    await page.locator(".ussd-option").filter({ hasText: "Run offline demo" }).click();
    await page.getByTestId("call-layer").getByRole("button", { name: "OK" }).click();
    await expect(page.getByTestId("ussd-text")).toContainText("Welcome to PhoneBot");
  });
});
