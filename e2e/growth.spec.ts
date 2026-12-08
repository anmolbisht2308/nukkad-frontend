import { expect, test } from "@playwright/test";
import { API, apiCall, freshPhone, login, statePath, tokenOf } from "./env";

/* Dec 2026 release: PINs on business accounts, self-serve listing + admin approval,
   verified-visit reviews, and the SEO / sharing surface. */

/** A fresh account with a PIN (each test gets its own phone: login codes are limited to one a minute per number). */
async function accountWithPin(pin = "482613") {
  const phone = freshPhone();
  const token = await login(phone, "Pin Owner");
  expect((await apiCall("/api/auth/pin", { token, body: { pin } })).status).toBe(200);
  return phone;
}

test.describe("business account PIN", () => {
  test("a PIN account can't log in with the code alone", async () => {
    const phone = await accountWithPin();
    const otp = await apiCall<{ devCode: string }>("/api/auth/otp", { body: { phone } });
    const noPin = await apiCall<{ code?: string }>("/api/auth/verify", { body: { phone, code: otp.data.devCode } });
    expect(noPin.status).toBe(401);
    expect(noPin.data.code).toBe("pin_required");
    const wrong = await apiCall("/api/auth/verify", { body: { phone, code: otp.data.devCode, pin: "730418" } });
    expect(wrong.status).toBe(401);
    expect((await apiCall("/api/auth/verify", { body: { phone, code: otp.data.devCode, pin: "482613" } })).status).toBe(200);
  });

  test("weak PINs are refused", async () => {
    const token = await login(freshPhone());
    expect((await apiCall("/api/auth/pin", { token, body: { pin: "123456" } })).status).toBe(400);
    // new PINs are 6 digits
    expect((await apiCall("/api/auth/pin", { token, body: { pin: "4826" } })).status).toBe(400);
  });

  test("the login sheet asks for the PIN after the code", async ({ page }) => {
    const phone = await accountWithPin();
    await page.goto("/merchant");
    await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
    await page.getByPlaceholder("98765 43210").fill(phone);
    await page.getByRole("button", { name: "Send code" }).click();
    const dev = page.getByText(/Your code is/).getByRole("button");
    await dev.click();
    await page.getByRole("button", { name: "Verify & continue" }).click();
    await expect(page.getByRole("heading", { name: "Enter your PIN" })).toBeVisible();
    await page.getByLabel("PIN").fill("482613");
    await page.getByRole("button", { name: "Log in" }).last().click();
    await expect(page.getByRole("heading", { name: "Enter your PIN" })).toBeHidden();
  });
});

test.describe("list your business", () => {
  test("a new owner lists a business, it stays hidden until an admin approves it", async ({ page }) => {
    const phone = freshPhone();
    const token = await login(phone, "Asha Owner");
    await page.goto("/");
    await page.evaluate((t) => localStorage.setItem("nukkad.token", t), token);
    await page.goto("/list");
    const name = `Asha Kulfi ${Date.now() % 100000}`;
    await page.getByRole("button", { name: /Street stall/ }).click();
    await page.getByPlaceholder("e.g. Sharma Ji Momos").fill(name);
    await page.getByPlaceholder("e.g. Civil Lines").fill("Model Town");
    await page.getByPlaceholder("e.g. 5 PM – 11 PM").fill("4 PM – 10 PM");
    await page.getByLabel("PIN", { exact: true }).fill("482613");
    await page.getByLabel("Repeat PIN").fill("482613");
    await page.getByRole("button", { name: "Send for approval" }).click();
    await expect(page).toHaveURL(/\/merchant/);
    await expect(page.getByText("Waiting for approval")).toBeVisible();

    // hidden from the public
    const mine = await apiCall<{ items: { _id: string; slug: string; name: string }[] }>("/api/merchant/businesses", { token: await page.evaluate(() => localStorage.getItem("nukkad.token")!) });
    const biz = mine.data.items.find((b) => b.name === name)!;
    expect((await apiCall(`/api/businesses/${biz.slug}`)).status).toBe(404);
    const search = await apiCall<{ items: { slug: string }[] }>("/api/businesses?limit=50");
    expect(search.data.items.some((b) => b.slug === biz.slug)).toBe(false);

    // admin approves
    const queue = await apiCall<{ items: { _id: string }[] }>("/api/admin/businesses", { token: tokenOf("admin") });
    expect(queue.data.items.some((b) => b._id === biz._id)).toBe(true);
    expect((await apiCall(`/api/admin/businesses/${biz._id}/approve`, { method: "POST", token: tokenOf("admin") })).status).toBe(200);
    expect((await apiCall(`/api/businesses/${biz.slug}`)).status).toBe(200);

    // next login needs the PIN they set
    const otp = await apiCall<{ devCode: string }>("/api/auth/otp", { body: { phone } });
    expect((await apiCall<{ code?: string }>("/api/auth/verify", { body: { phone, code: otp.data.devCode } })).data.code).toBe("pin_required");
    expect((await apiCall("/api/auth/verify", { body: { phone, code: otp.data.devCode, pin: "482613" } })).status).toBe(200);
  });

  test("non-admins can't approve listings", async () => {
    expect((await apiCall("/api/admin/businesses", { token: tokenOf("merchant") })).status).toBe(403);
    expect((await apiCall("/api/admin/businesses", { token: tokenOf("player") })).status).toBe(403);
  });

  test.describe("admin queue", () => {
    test.use({ storageState: statePath("admin") });
    test("shows the listing tabs", async ({ page }) => {
      await page.goto("/admin");
      await expect(page.getByRole("tab", { name: /To approve/ })).toBeVisible();
      await page.getByRole("tab", { name: /Live/ }).click();
      await expect(page.getByRole("link", { name: "Preview page" }).first()).toBeVisible();
    });
  });
});

test.describe("verified reviews", () => {
  test("only someone who redeemed a coupon can review, and the rating updates", async ({ page }) => {
    const feed = await apiCall<{ deals: { _id: string; business: { slug: string } }[] }>("/api/feed?when=week");
    const deal = feed.data.deals.find((d) => d.business.slug === "momo-bros-truck") ?? feed.data.deals[0];
    const slug = deal.business.slug;
    const token = await login(freshPhone(), "Review Tester");

    const before = await apiCall(`/api/businesses/${slug}/reviews`, { method: "POST", token, body: { rating: 5 } });
    expect(before.status).toBe(403);

    const claim = await apiCall<{ claim: { code: string } }>(`/api/deals/${deal._id}/claim`, { method: "POST", token });
    expect((await apiCall("/api/merchant/redeem", { token: tokenOf("admin"), body: { code: claim.data.claim.code } })).status).toBe(200);

    await page.goto("/");
    await page.evaluate((t) => localStorage.setItem("nukkad.token", t), token);
    await page.goto(`/b/${slug}#reviews`);
    await page.getByRole("button", { name: /How was it\?/ }).click();
    await page.getByRole("radio", { name: "4 stars" }).click();
    const text = `Jhol momos were great ${Date.now() % 1e6}`;
    await page.getByPlaceholder("What did you have? Would you go back?").fill(text);
    await page.getByRole("button", { name: "Post review" }).click();
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByText("Visited with a coupon").first()).toBeVisible();

    const r = await apiCall<{ rating: { count: number } }>(`/api/businesses/${slug}/reviews`);
    expect(r.data.rating.count).toBeGreaterThan(0);
  });
});

test.describe("search & sharing", () => {
  test("robots, sitemap and manifest are served", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Sitemap:");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/b/momo-bros-truck");
    expect(sitemap).toContain("/bareilly/food-trucks");
    expect((await request.get("/manifest.webmanifest")).status()).toBe(200);
    expect((await request.get("/icons/192")).headers()["content-type"]).toContain("image/png");
  });

  test("a business page has a share preview, structured data and WhatsApp share", async ({ page, request }) => {
    await page.goto("/b/momo-bros-truck");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(JSON.parse(ld!)["@type"]).toBe("FoodEstablishment");
    await expect(page.getByRole("button", { name: "WhatsApp" })).toBeVisible();
    expect((await request.get("/b/momo-bros-truck/opengraph-image")).headers()["content-type"]).toContain("image/png");
  });

  test("city category pages list the right places", async ({ page }) => {
    await page.goto("/bareilly/food-trucks");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Food trucks");
    await expect(page.getByRole("link", { name: /Momo Bros Truck/ })).toBeVisible();
    await page.goto("/bareilly/turfs");
    await expect(page.getByRole("link", { name: /Box Cricket Hub/ })).toHaveAttribute("href", "/play/box-cricket-hub");
  });

  test("the feed only shows deals from the chosen city", async () => {
    const r = await apiCall<{ deals: unknown[] }>("/api/feed?city=moradabad&when=week");
    expect(r.data.deals).toHaveLength(0);
    expect(API).toBeTruthy();
  });
});
