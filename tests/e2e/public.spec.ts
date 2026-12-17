import { test, expect } from "@playwright/test";

for (const path of [
  "/",
  "/join",
  "/wiki",
  "/wiki/whatsapp",
  "/destinations",
  "/routes/under-100-km",
  "/routes/weekend-tours",
  "/rides",
  "/posts",
  "/blogs",
  "/maintenance",
  "/maintenance/garages",
  "/maintenance/garages/pfb-customs",
  "/maintenance/manuals",
  "/maintenance/sos",
  "/contact",
  "/login",
  "/signup",
  "/reset",
]) {
  test(path + " renders without horizontal overflow", async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      )
      .toBeLessThanOrEqual(1);
  });
}

test("WhatsApp invite is fetched via API on click, never hard-coded on the frontend, and editor entry point works", async ({
  page,
}) => {
  const response = await page.goto("/join");
  const initialHtml = await response!.text();
  expect(initialHtml).not.toContain("chat.whatsapp.com");
  expect(initialHtml).not.toContain("tinyurl.com");
  await expect(
    page.locator('a[href*="chat.whatsapp.com"]'),
  ).toHaveCount(0);
  await expect(page.locator('a[href*="tinyurl.com"]')).toHaveCount(0);

  const inviteResponsePromise = page.waitForResponse(
    (res) =>
      res.url().endsWith("/api/whatsapp-invite") &&
      res.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: /Reveal WhatsApp invite/i })
    .click();
  const inviteResponse = await inviteResponsePromise;
  expect(inviteResponse.status()).toBe(200);
  expect(inviteResponse.headers()["cache-control"]).toContain("no-store");

  await expect(
    page.getByRole("link", { name: "Join the WhatsApp group" }),
  ).toHaveAttribute(
    "href",
    "https://chat.whatsapp.com/FixtureInviteForAutomatedTests",
  );
  await expect(
    page.locator('img[src^="data:image/png;base64,"]'),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("whatsapp-invite.png");
  await page
    .getByRole("link", { name: "Import an announcement into a draft" })
    .click();
  await expect(page).toHaveURL(/\/login\?next=%?\/?(?:2F)?write/i);
});

test("destination search, sharing and CSV export work", async ({ page }) => {
  await page.goto("/destinations/archive");
  const search = page.getByRole("searchbox");
  await expect(async () => {
    await search.fill("");
    await search.fill("Nandi");
    await expect(page.getByText("1 of 109 destinations")).toBeVisible({
      timeout: 500,
    });
  }).toPass({ timeout: 8_000 });
  await expect(page).toHaveURL(/q=Nandi/);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download 1 record as CSV/i }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
});

test("crawler routes and missing content return expected status", async ({
  request,
}) => {
  for (const path of [
    "/sitemap.xml",
    "/robots.txt",
    "/rss.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/manifest.webmanifest",
    "/md/wiki/whatsapp",
  ]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  for (const path of [
    "/rides/unknown-ride",
    "/rides/unknown-ride/calendar",
    "/posts/unknown-post",
    "/does-not-exist",
  ]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test("confirmed ride details and calendar export match the ride fixture", async ({
  page,
  request,
}) => {
  await page.goto("/rides/test-breakfast-ride");
  await expect(
    page.getByRole("heading", { name: "Test breakfast ride", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Test meeting point")).toBeVisible();
  const calendar = await request.get("/rides/test-breakfast-ride/calendar");
  expect(calendar.status()).toBe(200);
  expect(calendar.headers()["content-type"]).toContain("text/calendar");
  expect(await calendar.text()).toContain("SUMMARY:Test breakfast ride");
});

test("manufacturer manuals directory searches and filters cleanly", async ({
  page,
}) => {
  await page.goto("/maintenance/manuals");
  const search = page.getByRole("searchbox");
  await search.fill("Himalayan");
  await expect(page.getByText("1 manufacturer listed")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Royal Enfield" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("17 manufacturers listed")).toBeVisible();
});
