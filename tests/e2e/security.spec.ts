import { test, expect } from "@playwright/test";

test("security headers are set and X-Powered-By is removed", async ({ request }) => {
  for (const path of ["/", "/login", "/posts"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["x-powered-by"], path).toBeUndefined();
    expect(headers["x-frame-options"], path).toBe("SAMEORIGIN");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["referrer-policy"], path).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headers["permissions-policy"], path).toContain("camera=()");
    expect(headers["strict-transport-security"], path).toContain("max-age=");
    expect(headers["content-security-policy"], path).toContain(
      "frame-ancestors 'self'",
    );
    expect(headers["content-security-policy-report-only"], path).toContain(
      "default-src 'self'",
    );
  }
});

test("plain HTTP requests for production hosts redirect permanently to HTTPS", async ({
  request,
}) => {
  const response = await request.get("/join?ref=test", {
    maxRedirects: 0,
    headers: {
      "x-forwarded-proto": "http",
      "x-forwarded-host": "www.bangalorebikes.com",
    },
  });
  expect(response.status()).toBe(308);
  expect(response.headers()["location"]).toBe(
    "https://www.bangalorebikes.com/join?ref=test",
  );
});

test("security.txt and the 404 page expose expected metadata and heading", async ({
  page,
  request,
}) => {
  const securityTxt = await request.get("/.well-known/security.txt");
  expect(securityTxt.status()).toBe(200);
  const body = await securityTxt.text();
  expect(body).toContain("Contact:");
  expect(body).toContain("Expires:");

  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(/Page not found/i);
  await expect(
    page.getByRole("heading", { name: "Page not found", level: 1 }),
  ).toBeVisible();
});
