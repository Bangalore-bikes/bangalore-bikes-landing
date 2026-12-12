import assert from "node:assert/strict";
import test from "node:test";

import { AuthError } from "../src/lib/auth/service.ts";
import { errorResponse, readJson, MAX_JSON_BYTES } from "../src/lib/http.ts";

test("JSON bodies are bounded even when Content-Length is missing or false", async () => {
  for (const contentLength of [undefined, "1"]) {
    const headers = { "Content-Type": "application/json" };
    if (contentLength) headers["Content-Length"] = contentLength;
    const request = new Request("https://example.com/api/posts", {
      method: "POST",
      headers,
      body: JSON.stringify({ body: "x".repeat(MAX_JSON_BYTES) }),
    });
    assert.equal(await readJson(request), null);
  }
});

test("browser cross-origin writes and form/text bodies are rejected", async () => {
  for (const headers of [
    { "Content-Type": "text/plain" },
    { "Content-Type": "application/json", Origin: "https://attacker.example" },
    { "Content-Type": "application/json", "Sec-Fetch-Site": "cross-site" },
  ]) {
    assert.equal(
      await readJson(
        new Request("https://example.com/api/account/login", {
          method: "POST",
          headers,
          body: '{"email":"test@example.com"}',
        }),
      ),
      null,
    );
  }
  assert.deepEqual(
    await readJson(
      new Request("https://example.com/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://example.com",
        },
        body: '{"ok":true}',
      }),
    ),
    { ok: true },
  );
});
import { PostError } from "../src/lib/posts/repository.ts";

test("post conflicts answer 409 and missing posts answer 404", async () => {
  assert.equal(errorResponse(new PostError("CONFLICT", "changed")).status, 409);
  assert.equal(
    errorResponse(new PostError("BAD_STATE", "already live")).status,
    409,
  );
  assert.equal(errorResponse(new PostError("NOT_FOUND", "gone")).status, 404);
  assert.equal(errorResponse(new PostError("FORBIDDEN", "nope")).status, 403);
  assert.equal(
    errorResponse(new PostError("INVALID_INPUT", "bad")).status,
    400,
  );
  const note = await errorResponse(
    new PostError("NOTE_REQUIRED", "explain"),
  ).json();
  assert.equal(note.message, "explain");
});

test("auth failures map to their real status codes", () => {
  assert.equal(
    errorResponse(new AuthError("INVALID_CREDENTIALS", "no")).status,
    401,
  );
  assert.equal(
    errorResponse(new AuthError("UNVERIFIED", "confirm")).status,
    403,
  );
  assert.equal(
    errorResponse(new AuthError("EMAIL_TAKEN", "taken")).status,
    409,
  );
  assert.equal(
    errorResponse(new AuthError("INVALID_TOKEN", "used")).status,
    400,
  );
  assert.equal(
    errorResponse(new AuthError("WEAK_PASSWORD", "short")).status,
    400,
  );
});

test("throttling answers 429 with a Retry-After header", async () => {
  const response = errorResponse(new AuthError("THROTTLED", "later", 900));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "900");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("an unconfigured database reports 503 rather than 500", () => {
  const response = errorResponse(new Error("no such table: posts"));
  assert.equal(response.status, 503);
  assert.equal(
    errorResponse(new Error("TURSO_DATABASE_URL is not configured")).status,
    503,
  );
});

import { SECURITY_HEADERS, httpsRedirectUrl } from "../src/lib/security/headers.ts";

test("security headers cover clickjacking, MIME sniffing, referrer, permissions, HSTS and CSP", () => {
  const map = new Map(SECURITY_HEADERS.map((h) => [h.key.toLowerCase(), h.value]));
  assert.ok(map.get("content-security-policy")?.includes("frame-ancestors 'self'"));
  assert.ok(map.get("content-security-policy-report-only")?.includes("default-src 'self'"));
  assert.equal(map.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(map.get("x-content-type-options"), "nosniff");
  assert.equal(map.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.ok(map.get("permissions-policy")?.includes("camera=()"));
  assert.ok(map.get("strict-transport-security")?.includes("max-age="));
});

test("HTTP-to-HTTPS redirect applies only to non-local production HTTP requests", () => {
  const prodHttp = new Request("http://www.bangalorebikes.com/posts?tag=rides", {
    headers: {
      "x-forwarded-proto": "http",
      "x-forwarded-host": "www.bangalorebikes.com",
    },
  });
  assert.equal(
    httpsRedirectUrl(prodHttp, { nodeEnv: "production" }),
    "https://www.bangalorebikes.com/posts?tag=rides",
  );
  assert.equal(httpsRedirectUrl(prodHttp, { nodeEnv: "development" }), null);

  const prodHttps = new Request("https://www.bangalorebikes.com/posts", {
    headers: { "x-forwarded-proto": "https" },
  });
  assert.equal(httpsRedirectUrl(prodHttps, { nodeEnv: "production" }), null);

  const localHttp = new Request("http://localhost:3117/login", {
    headers: { "x-forwarded-proto": "http", host: "localhost:3117" },
  });
  assert.equal(httpsRedirectUrl(localHttp, { nodeEnv: "production" }), null);
});
