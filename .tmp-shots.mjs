import { chromium } from "@playwright/test";

const out = "C:/Users/biswa/AppData/Local/Temp/opencode/pb";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];

async function shot(name, width, height, run) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[${name}] console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`[${name}] pageerror: ${err.message}`));
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  if (run) await run(page);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(name, "overflowX:", overflow);
  await context.close();
}

const call = async (page) => {
  await page.getByTestId("call-button").click();
  await page.getByTestId("ussd-text").waitFor();
  await page.waitForTimeout(500);
};
const pick = async (page, n) => {
  await page.locator(".ussd-option").nth(n).click();
  await page.locator(".ussd-btn-send").click();
};

await shot("flow-dialed", 1440, 900, async (page) => {
  await call(page);
  await pick(page, 0);
  await page.locator(".ussd-input").fill("What is photosynthesis?");
  await page.locator(".ussd-btn-send").click();
  await page.getByTestId("ussd-stream").waitFor();
  await page.waitForTimeout(450);
});

await shot("flow-answer", 1440, 900, async (page) => {
  await call(page);
  await pick(page, 0);
  await page.locator(".ussd-input").fill("What is photosynthesis?");
  await page.locator(".ussd-btn-send").click();
  await page.getByTestId("ussd-stream").waitFor();
  await page.getByTestId("ussd-text").waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
});

await shot("flow-more", 1440, 900, async (page) => {
  await call(page);
  await pick(page, 0);
  await page.locator(".ussd-input").fill("What is photosynthesis?");
  await page.locator(".ussd-btn-send").click();
  await page.getByTestId("ussd-stream").waitFor();
  await page.getByTestId("ussd-text").waitFor({ timeout: 15000 });
  const more = page.locator(".ussd-option").first();
  if ((await more.innerText()).includes("More")) {
    await more.click();
    await page.locator(".ussd-btn-send").click();
    await page.waitForTimeout(500);
  }
});

await shot("flow-quiz", 1440, 900, async (page) => {
  await call(page);
  await pick(page, 1);
  await pick(page, 0);
  await page.locator(".ussd-input").fill("football");
  await page.locator(".ussd-btn-send").click();
  await page.locator(".ussd-choice, .ussd-option").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
});

await shot("flow-quiz-result", 1440, 900, async (page) => {
  await call(page);
  await pick(page, 1);
  await pick(page, 0);
  await page.locator(".ussd-input").fill("football");
  await page.locator(".ussd-btn-send").click();
  await page.locator(".ussd-option").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  await pick(page, 0);
  await page.waitForTimeout(400);
});

await shot("flow-mobile-menu", 390, 844, async (page) => {
  await call(page);
});

await shot("design-1440", 1440, 900, async (page) => {
  await page.goto("http://localhost:3000/design", { waitUntil: "networkidle" });
});

console.log("errors:", errors.length ? errors.join("\n") : "none");
await browser.close();
