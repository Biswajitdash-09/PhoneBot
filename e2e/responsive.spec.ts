import { expect, test } from "@playwright/test";
import { dial, trackErrors } from "./helpers";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844, frameRadius: "0px" },
  { name: "tablet", width: 820, height: 1180, frameRadius: null },
  { name: "desktop", width: 1440, height: 900, frameRadius: null },
] as const;

for (const viewport of VIEWPORTS) {
  test(`${viewport.name} layout keeps the phone usable without overflow`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.getByTestId("phone")).toBeVisible();
    await expect(page.getByTestId("dialer")).toBeVisible();

    // Touch targets stay at or above the 44-unit minimum.
    const callBox = await page.getByTestId("call-button").boundingBox();
    expect(callBox).not.toBeNull();
    expect(callBox!.width).toBeGreaterThanOrEqual(44);
    expect(callBox!.height).toBeGreaterThanOrEqual(44);
    const keyBoxes = await page.locator(".key").evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      }),
    );
    expect(keyBoxes.length).toBe(12);
    for (const box of keyBoxes) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    // Mobile is frameless; wider layouts show the device bezel.
    const frameStyle = await page.locator(".phone-frame").evaluate((node) => {
      const style = getComputedStyle(node);
      return { radius: style.borderTopLeftRadius, borderWidth: style.borderTopWidth };
    });
    if (viewport.frameRadius) {
      expect(frameStyle.radius).toBe(viewport.frameRadius);
      expect(frameStyle.borderWidth).toBe("0px");
    } else {
      expect(frameStyle.borderWidth).not.toBe("0px");
    }

    // The USSD dialog always fits inside the viewport once opened.
    await dial(page);
    const dialog = page.getByRole("dialog", { name: "PhoneBot USSD session" });
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(viewport.height + 1);

    // Desktop swaps the side stage for the sidebar; tablet keeps the side stage.
    if (viewport.name === "desktop") {
      // Desktop shows the sticky phone beside the page, with no second navigation
      await expect(page.locator(".topbar-nav")).toBeVisible();
      await expect(page.locator(".stage-side")).toBeHidden();
    }
    if (viewport.name === "tablet") {
      await expect(page.locator(".stage-side")).toBeVisible();
    }
    if (viewport.name === "mobile") {
      await expect(page.locator(".stage-side")).toBeHidden();
    }
    expect(errors).toEqual([]);
  });
}

test("install sheet traps focus and returns it to the trigger on Escape", async ({ page }) => {
  await page.goto("/");
  const trigger = page.locator(".topbar").getByRole("button", { name: /Install/ });
  await trigger.click();
  const sheet = page.getByTestId("install-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Install PhoneBot" })).toBeVisible();

  // Tabbing stays inside the sheet while it is open.
  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press(index % 2 === 0 ? "Tab" : "Shift+Tab");
    const inside = await page.evaluate(() => Boolean(document.activeElement?.closest(".sheet")));
    expect(inside).toBe(true);
  }

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});
