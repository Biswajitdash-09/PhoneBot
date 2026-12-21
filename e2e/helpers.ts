import { expect, type Page } from "@playwright/test";

/** Click the dial button and wait for the main menu to arrive. */
export async function dial(page: Page): Promise<void> {
  await page.getByTestId("call-button").click();
  await expect(page.getByTestId("ussd-text")).toContainText("Welcome to PhoneBot!");
}

/** Pick an option row by its label and press the dialog's primary action. */
export async function chooseOption(page: Page, label: string): Promise<void> {
  await page.locator(".ussd-option").filter({ hasText: label }).first().click();
  await page.locator(".ussd-btn-send").click();
}

/** Type free text into the reply box and press Send. */
export async function sendText(page: Page, text: string): Promise<void> {
  await page.locator(".ussd-input").fill(text);
  await page.locator(".ussd-btn-send").click();
}

/** Collect console errors and uncaught page errors for a page. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}
