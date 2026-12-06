import { expect, test, type Page } from "@playwright/test";
import { DEFAULT_PRICE_CATALOG } from "../../src/lib/pricingCatalog";

const widths = [320, 360, 375, 390, 428, 768, 1024, 1440];
const publicRoutes = [
  "/", "/our-plates", "/how-it-works", "/faqs", "/contact", "/reviews",
  "/information/terms", "/information/cancellations-and-refunds",
  "/information/warranty", "/information/privacy", "/information/delivery",
  "/information/road-legal-vs-show",
  "/review", "/checkout", "/admin/login", "/admin/accept-invite", "/admin/set-password",
];
const products = [
  "hand-crafted-show-plate", "2d-road-legal", "2d-show-plate", "crystal-3d", "black-4d",
];

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/pricing", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ success: true, data: DEFAULT_PRICE_CATALOG, message: "Responsive test prices" }),
  }));
});

async function openConfigurator(page: Page, product: string) {
  const pricingReady = page.waitForResponse((response) => response.url().endsWith("/api/v1/pricing"));
  await page.goto(`/design?product=${product}&new=1`);
  await pricingReady;
  await page.getByRole("heading", { level: 1 }).waitFor();
}

async function expectNoPageOverflow(page: Page, label: string) {
  const width = await page.evaluate(() => {
    const root = document.documentElement;
    return { client: root.clientWidth, document: root.scrollWidth, body: document.body.scrollWidth };
  });
  expect(width.document, `${label}: document overflows by ${width.document - width.client}px`).toBeLessThanOrEqual(width.client + 1);
  expect(width.body, `${label}: body overflows by ${width.body - width.client}px`).toBeLessThanOrEqual(width.client + 1);
  await page.evaluate(() => window.scrollTo({ left: 10000, top: window.scrollY }));
  expect(await page.evaluate(() => window.scrollX), `${label}: page can pan horizontally`).toBe(0);
}

for (const width of widths) {
  test(`public routes fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    for (const route of publicRoutes) {
      await page.goto(route);
      await page.locator("main").waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await expectNoPageOverflow(page, route);
    }
    for (const product of products) {
      await openConfigurator(page, product);
      await expectNoPageOverflow(page, `design ${product}`);
    }
  });
}

for (const width of [320, 375, 428]) {
  test(`configured plate, cart, review and checkout fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await openConfigurator(page, "hand-crafted-show-plate");
    await page.getByRole("textbox", { name: /Enter your registration/ }).fill("MOBILE QA");
    await expect(page.getByRole("textbox", { name: /Enter your registration/ })).toHaveValue("MOBILE QA");
    for (const step of ["1 Registration", "2 Size", "3 Borders", "4 Logo", "5 Slogan", "6 Fixings"]) {
      await page.getByRole("button", { name: step }).click();
      await expectNoPageOverflow(page, `design step ${step}`);
    }
    await page.getByRole("button", { name: "Add to Cart" }).click();
    await page.getByRole("dialog").waitFor();
    await expectNoPageOverflow(page, "cart drawer");
    await page.getByRole("link", { name: "Review & Checkout" }).click();
    await page.getByRole("heading", { name: "Check your plate details" }).waitFor();
    await expectNoPageOverflow(page, "populated review");
    await page.getByRole("checkbox", { name: /I have checked/ }).check();
    await page.getByRole("button", { name: "Continue to Checkout" }).click();
    await page.getByRole("heading", { name: "Checkout", exact: true }).waitFor();
    await expectNoPageOverflow(page, "populated checkout");
  });
}

test("road-legal flag and show-plate custom choices stay inside the viewport", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const product of products) {
    await openConfigurator(page, product);
    await page.getByRole("textbox", { name: /Enter your registration/ }).fill("AB76 BCD");
    expect(await page.locator(".plate-canvas").first().evaluate((plate) => getComputedStyle(plate).touchAction)).toContain("pan-y");
    const steps = await page.locator('[aria-label="Configuration steps"] button').allTextContents();
    for (let i = 0; i < steps.length; i++) {
      await page.locator('[aria-label="Configuration steps"] button').nth(i).click();
      await expectNoPageOverflow(page, `${product} step ${i + 1}`);
    }
    if (product === "2d-road-legal") {
      await page.getByRole("button", { name: /Country Flag/ }).click();
      await page.getByRole("button", { name: /United Kingdom — UK/ }).click();
      await expectNoPageOverflow(page, "road-legal flag");
      await page.screenshot({ path: testInfo.outputPath("road-legal-mobile.png"), fullPage: true });
    }
  }
});

test("open mobile menus and dialogs do not make the page pan", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expectNoPageOverflow(page, "mobile navigation");
  await page.getByRole("button", { name: "Close navigation" }).click();
  await page.getByRole("button", { name: "How We Make Your Plate" }).first().click();
  await expectNoPageOverflow(page, "manufacturing dialog");
});
