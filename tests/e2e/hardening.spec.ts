import { test, expect } from "@playwright/test";

test("/og rejects unsigned or tampered requests and serves valid signed cards", async ({
  page,
  request,
}) => {
  const unsigned = await request.get("/og?title=Spoofed+announcement");
  expect(unsigned.status()).toBe(403);
  expect(unsigned.headers()["cache-control"]).toContain("no-store");

  const tampered = await request.get("/og?title=Spoofed&sig=deadbeef");
  expect(tampered.status()).toBe(403);

  await page.goto("/posts");
  const ogUrl = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(ogUrl).toBeTruthy();
  const parsed = new URL(ogUrl!);
  expect(parsed.pathname).toBe("/og");
  expect(parsed.searchParams.get("sig")).toBeTruthy();

  const valid = await request.get(`${parsed.pathname}${parsed.search}`);
  expect(valid.status()).toBe(200);
  expect(valid.headers()["content-type"]).toContain("image/png");
  expect(valid.headers()["cache-control"]).toContain("immutable");
});

test("/api/images/search requires a session and rejects invalid query parameters", async ({
  request,
}) => {
  const anonymous = await request.get("/api/images/search?q=motorcycle");
  expect(anonymous.status()).toBe(401);

  const login = await request.post("/api/account/login", {
    data: {
      email: "ride-author@example.test",
      password: "Playwright fixture passphrase 2026",
    },
  });
  expect(login.status()).toBe(200);
  const setCookie = login.headers()["set-cookie"] ?? "";
  expect(setCookie).toContain("bb_session=");
  expect(setCookie).toContain("HttpOnly");
  expect(setCookie).toContain("Secure");

  const unknownParam = await request.get(
    "/api/images/search?q=motorcycle&license=by",
  );
  expect(unknownParam.status()).toBe(400);

  const badLimit = await request.get(
    "/api/images/search?q=motorcycle&limit=99",
  );
  expect(badLimit.status()).toBe(400);
});

test("/login and /signup do not render disabled Coming soon buttons", async ({
  page,
}) => {
  for (const path of ["/login", "/signup"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: /coming soon/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /google|github/i })).toHaveCount(0);
  }
});
