import { test, expect, type Page } from "@playwright/test";

/** The basket in a real browser. Runs against the local site, so test orders land in the local database only. */
const SLUG = "bosch-wan28254gb";
const LINE = JSON.stringify([{ slug: SLUG, qty: 1, services: ["install"] }]);
const seed = (page: Page, value: string) => page.addInitScript((v) => {
  if (sessionStorage.getItem("seeded")) return;
  localStorage.setItem("ka_basket", v);
  sessionStorage.setItem("seeded", "1");
}, value);
const money = (s: string) => Number(s.replace(/[^0-9.]/g, ""));
const total = (page: Page) => page.getByRole("complementary", { name: "Order summary" }).locator("dd").last();
const send = (page: Page) => page.getByRole("button", { name: "Send order request" }).click();

async function checkPostcode(page: Page, postcode: string) {
  await page.getByLabel("Delivery postcode").fill(postcode);
  await page.getByRole("button", { name: "Check", exact: true }).click();
}
async function fillIn(page: Page) {
  const n = String(Date.now()).slice(-7) + Math.floor(Math.random() * 90 + 10);
  await page.getByLabel("Your name").fill("E2E Test");
  await page.getByLabel("Phone", { exact: true }).fill(`07${n}`);
  await page.getByLabel(/^Email/).fill(`e2e-${n}@example.com`);
  await page.getByLabel("House number and street").fill("1 Test Street");
  await page.getByLabel("Town").fill("Ruislip");
}

test("from product page to a sent order request", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/products/${SLUG}`);
  const panel = page.getByRole("region", { name: "Order this product" });
  await panel.getByLabel(/^Installation/).check();
  await panel.getByRole("button", { name: "Add to basket" }).click();
  await expect(panel.getByRole("status")).toContainText("Added");
  await panel.getByRole("link", { name: "View basket" }).click();
  await expect(total(page)).toBeVisible();
  const before = money(await total(page).innerText());

  await checkPostcode(page, "SW1A 1AA");
  await expect(page.getByText(/outside our 8-mile delivery area/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send order request" })).toHaveCount(0);

  await checkPostcode(page, "UB8 1JG");
  await expect(page.getByText(/We deliver to UB8 1JG/)).toBeVisible();
  expect(money(await total(page).innerText())).toBe(before + 20);

  await fillIn(page);
  await send(page);
  await expect(page.getByText(/Your reference is KA-[0-9A-F]{8}/)).toBeInViewport({ timeout: 15000 });
  expect(await page.evaluate(() => localStorage.getItem("ka_basket"))).toBe("[]");
  expect(errors).toEqual([]);
});

test("a price that changed is shown to the customer, and nothing is sent until they agree", async ({ page }) => {
  await seed(page, LINE);
  await page.route("**/api/basket", async (route) => { // the page is showing an out-of-date total
    const r = await route.fetch();
    const j = await r.json();
    await route.fulfill({ response: r, json: { ...j, total: j.total - 10 } });
  });
  await page.goto("/basket");
  await checkPostcode(page, "HA4 0QP");
  await fillIn(page);
  const stale = await total(page).innerText();
  await send(page);
  await expect(page.getByRole("alert").filter({ hasText: "has changed" })).toBeVisible({ timeout: 15000 });
  expect(await total(page).innerText()).not.toBe(stale);
  await expect(page.getByLabel("Your name")).toHaveValue("E2E Test");
});

test("a dropped connection keeps everything, and the retry is the same order", async ({ page }) => {
  await seed(page, LINE);
  const ids: string[] = [];
  await page.route("**/api/orders", async (route) => {
    ids.push(route.request().postDataJSON().requestId);
    if (ids.length === 1) await route.abort(); else await route.continue();
  });
  await page.goto("/basket");
  await checkPostcode(page, "HA4 0QP");
  await fillIn(page);
  await send(page);
  await expect(page.getByRole("alert").filter({ hasText: "didn't send" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("ka_basket"))).toContain(SLUG);
  await send(page);
  await expect(page.getByText(/Your reference is KA-/)).toBeVisible({ timeout: 15000 });
  expect(ids[1]).toBe(ids[0]);
});

test("a damaged or out-of-date basket never breaks the page", async ({ page }) => {
  await seed(page, "{not json");
  await page.goto("/basket");
  await expect(page.getByText("Your basket is empty.")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("ka_basket", JSON.stringify([{ slug: "gone-product", qty: 1, services: ["install"] }])));
  await page.reload();
  await page.getByRole("button", { name: "Remove it" }).click();
  await expect(page.getByText("Your basket is empty.")).toBeVisible();
});

test("no sideways scrolling at common widths", async ({ page }) => {
  await seed(page, LINE);
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/basket");
    await expect(total(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}px`).toBeLessThanOrEqual(0);
  }
});
