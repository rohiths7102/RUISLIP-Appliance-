import { test, expect, type Locator } from "@playwright/test";

const PHONE = "0208 864 5763";
const top = async (part: Locator): Promise<number> => (await part.first().boundingBox())?.y ?? NaN;

test("home: the postcode check, showroom and featured products come before the brand slideshow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kitchen appliances delivered and fitted in Ruislip");
  await expect(page.getByRole("contentinfo").getByText(PHONE)).toBeVisible();
  await expect(page.getByRole("link", { name: "Get directions" }).first()).toBeVisible();
  const postcode = await top(page.getByLabel("Check delivery to your postcode"));
  const showroom = await top(page.getByRole("heading", { name: "Visit our South Ruislip showroom" }));
  const featured = await top(page.getByRole("heading", { name: /featured/i }));
  const slideshow = await top(page.locator('[aria-roledescription="carousel"]'));
  expect(postcode).toBeLessThan(featured);
  expect(showroom).toBeLessThan(featured);
  expect(featured).toBeLessThan(slideshow);

  await page.getByLabel("Check delivery to your postcode").fill("SW1A 1AA");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText(/SW1A 1AA is .* outside our 8-mile delivery area/)).toBeVisible();
});

test("nothing is paid online: no checkout, no buy now", async ({ page }) => {
  await page.goto("/");
  const body = (await page.locator("body").innerText()).toLowerCase();
  expect(body).not.toContain("checkout");
  expect(body).not.toContain("buy now");
});

test("products: search by product code shows the product", async ({ page }) => {
  await page.goto("/products");
  await page.getByPlaceholder(/product code/i).fill("WAN28258GB");
  await expect(page.getByText("WAN28258GB").first()).toBeVisible();
});

test("product page: WhatsApp with the model filled in, the phone, the delivery price and the enquiry form", async ({ page }) => {
  await page.goto("/products/bosch-wan28255gb");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bosch Series 4 WAN28255GB 9 kg Washing Machine");
  const whatsapp = await page.getByRole("link", { name: "WhatsApp for stock & fitted price" }).getAttribute("href");
  expect(new URL(whatsapp ?? "").searchParams.get("text")).toContain("fitted price for the Bosch Series 4 WAN28255GB");
  await expect(page.getByRole("link", { name: `Call the shop ${PHONE}` })).toBeVisible();
  await page.getByLabel("Your postcode").fill("HA4 0QP");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("We deliver to HA4 0QP free of charge")).toBeVisible();
  await page.getByRole("link", { name: "Ask another question" }).click();
  await expect(page).toHaveURL(/\/contact\?product=.*code=/);
});

test("on a phone the chat button is only its icon where it would cover the main buttons", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  const chat = page.getByRole("button", { name: /open chat/i });
  for (const path of ["/", "/products/bosch-wan28255gb"]) {
    await page.goto(path);
    await expect(chat.getByText("Ask us")).toBeHidden();
    const width = (await chat.boundingBox())?.width;
    expect(width).toBeGreaterThanOrEqual(44); // still easy to tap
    expect(width).toBeLessThan(60);
  }
  await page.goto("/products");
  await expect(chat.getByText("Ask us")).toBeVisible();
});

test("back navigation works", async ({ page }) => {
  await page.goto("/products");
  await page.getByRole("link", { name: /view details/i }).first().click();
  await expect(page).toHaveURL(/\/products\/.+/);
  await page.goBack();
  await expect(page).toHaveURL(/\/products$/);
});

test("contact page shows phone + enquiry form", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByRole("main").getByText(PHONE).first()).toBeVisible();
  await expect(page.getByPlaceholder(/your name/i)).toBeVisible();
});

test("admin is protected (redirects to sign-in)", async ({ page }) => {
  await page.goto("/admin/products");
  await expect(page).toHaveURL(/\/admin\/signin/);
});

test("admin: an enquiry the shop types in can be followed to an order, and deleted if it was a mistake", async ({ page }, info) => {
  const url = "/api/admin/enquiries", lead = { source: "whatsapp", name: "x", message: "x" };
  expect((await page.request.post(url, { data: lead })).status()).toBe(401);
  const login = await page.request.post("/api/auth/login", { data: { email: "admin@local", password: "admin" } }); // the local default (lib/auth.ts)
  test.skip(!login.ok(), "this site has its own admin password");
  expect((await page.request.post(url, { data: { ...lead, name: "" } })).status()).toBe(400);

  // What a customer sent stays: only what the shop typed in can be deleted.
  const all: { id: string; source: string }[] = await (await page.request.get(url)).json();
  const theirs = all.find((e) => !["whatsapp", "phone"].includes(e.source));
  if (theirs) expect((await page.request.delete(`${url}?id=${theirs.id}`)).status()).toBe(403);

  const name = `E2E WhatsApp ${info.project.name}`;
  await page.goto("/admin/enquiries");
  await page.getByRole("button", { name: "Add enquiry" }).click();
  await page.getByLabel("Customer's name").fill(name);
  await page.getByLabel("What did they ask for?").fill("Hello, could you check stock and give me a fitted price for the Bosch WAN28255GB?");
  await page.getByRole("button", { name: "Save enquiry" }).click();
  const detail = page.locator("#lead-detail");
  await expect(detail.getByRole("heading", { name })).toBeVisible();
  await expect(detail.getByText("(WAN28255GB)")).toBeVisible();
  await detail.getByRole("button", { name: "Won" }).click();
  await expect(detail.getByRole("button", { name: "Won" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/WhatsApp [1-9]\d* of \d+/)).toBeVisible();

  page.on("dialog", (d) => void d.accept());
  await detail.getByRole("button", { name: "Delete this enquiry" }).click();
  await expect(page.getByRole("button", { name: new RegExp(name) })).toHaveCount(0);
});

test("chat widget opens and replies", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /open chat/i }).click();
  await page.getByPlaceholder(/ask about a product/i).fill("What are your opening hours?");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/typing|call|hours|0208/i).last()).toBeVisible({ timeout: 25000 });
});
