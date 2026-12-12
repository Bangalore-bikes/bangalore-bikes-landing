import assert from "node:assert/strict";
import test from "node:test";

import {
  CoverImageError,
  assertRemoteImageUrl,
  imageUrlFromHtml,
  isBlockedHost,
  normalizeShareUrl,
  resolveCoverImage,
  resolveCoverImageField,
} from "../src/lib/posts/cover-image.ts";

function imageResponse() {
  return new Response(null, {
    status: 200,
    headers: { "content-type": "image/jpeg" },
  });
}

function htmlResponse(html) {
  return new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

test("private hosts and non-public addresses are blocked", () => {
  for (const host of [
    "localhost",
    "api.localhost",
    "printer.local",
    "db.internal",
    "intranet",
    "127.0.0.1",
    "10.1.2.3",
    "192.168.0.5",
    "172.20.0.1",
    "169.254.169.254",
    "::1",
    "fd00::1",
    "fe80::1",
  ]) {
    assert.equal(isBlockedHost(host), true, `${host} should be blocked`);
  }
  for (const host of ["i.pinimg.com", "images.unsplash.com", "203.0.113.10"]) {
    assert.equal(isBlockedHost(host), false, `${host} should be allowed`);
  }
});

test("cover URLs must be https, public, and free of credentials", () => {
  assert.equal(
    assertRemoteImageUrl("https://cdn.example.com/a.jpg").toString(),
    "https://cdn.example.com/a.jpg",
  );
  for (const bad of [
    "http://cdn.example.com/a.jpg",
    "https://user:pass@cdn.example.com/a.jpg",
    "https://localhost/a.jpg",
    "https://10.0.0.2/a.jpg",
    "https://cdn.example.com:8080/a.jpg",
    "not a url",
  ]) {
    assert.throws(() => assertRemoteImageUrl(bad), CoverImageError, bad);
  }
});

test("Open Graph and Twitter preview images are extracted", () => {
  const html = `
    <html><head>
      <meta content="https://i.pinimg.com/736x/aa/bb/photo.jpg" property="og:image">
      <meta name="twitter:image:src" content="https://i.pinimg.com/736x/cc/dd/other.jpg">
    </head></html>`;
  assert.equal(
    imageUrlFromHtml(html),
    "https://i.pinimg.com/736x/aa/bb/photo.jpg",
  );

  const lazy = `<meta name="twitter:image" content="https://cdn.example.com/t.png?w=800&amp;h=600">`;
  assert.equal(
    imageUrlFromHtml(lazy),
    "https://cdn.example.com/t.png?w=800&h=600",
  );

  assert.equal(imageUrlFromHtml("<html><head></head></html>"), null);
});

test("Pinterest share links are canonicalised to the bare pin URL", () => {
  assert.equal(
    normalizeShareUrl(
      new URL(
        "https://www.pinterest.com/pin/339247784411505211/sent/?invite_code=x&sender=1",
      ),
    ).toString(),
    "https://www.pinterest.com/pin/339247784411505211/",
  );
  assert.equal(
    normalizeShareUrl(new URL("https://in.pinterest.com/pin/42/")).toString(),
    "https://www.pinterest.com/pin/42/",
  );
  assert.equal(
    normalizeShareUrl(new URL("https://i.pinimg.com/736x/a.jpg")).toString(),
    "https://i.pinimg.com/736x/a.jpg",
  );
});

test("a pin that only offers the generic brand card is rejected", async () => {
  await assert.rejects(
    resolveCoverImage("https://pin.it/generic-10", {
      fetchImpl: async () =>
        htmlResponse(
          '<meta property="og:image" content="https://s.pinimg.com/images/facebook_share_image.png">',
        ),
    }),
    /generic site logo/,
  );
});

test("a direct image URL is kept", async () => {  const calls = [];
  const value = await resolveCoverImage("https://cdn.example.com/direct-1.jpg", {
    fetchImpl: async (url) => {
      calls.push(url);
      return imageResponse();
    },
  });
  assert.equal(value, "https://cdn.example.com/direct-1.jpg");
  assert.equal(calls.length, 1);
});

test("a redirect is followed to the final image", async () => {
  const value = await resolveCoverImage("https://pin.it/short-2", {
    fetchImpl: async (url) => {
      if (url === "https://pin.it/short-2") {
        return new Response(null, {
          status: 301,
          headers: { location: "https://www.example.com/pin/2/" },
        });
      }
      return imageResponse();
    },
  });
  assert.equal(value, "https://www.example.com/pin/2/");
});

test("a share page resolves to its preview image", async () => {
  const value = await resolveCoverImage("https://pin.it/short-3", {
    fetchImpl: async () =>
      htmlResponse(
        '<meta property="og:image" content="https://i.pinimg.com/736x/3b/90/photo.jpg">',
      ),
  });
  assert.equal(value, "https://i.pinimg.com/736x/3b/90/photo.jpg");
});

test("a share page preview is resolved relative to the page", async () => {
  const value = await resolveCoverImage("https://blog.example.com/post-4", {
    fetchImpl: async () => htmlResponse('<meta name="og:image" content="/cover-4.jpg">'),
  });
  assert.equal(value, "https://blog.example.com/cover-4.jpg");
});

test("unusable links fail with an actionable message", async () => {
  await assert.rejects(
    resolveCoverImage("https://example.com/file-5.pdf", {
      fetchImpl: async () =>
        new Response(null, {
          status: 200,
          headers: { "content-type": "application/pdf" },
        }),
    }),
    /does not point to an image/,
  );

  await assert.rejects(
    resolveCoverImage("https://example.com/page-6", {
      fetchImpl: async () => htmlResponse("<html><body>No preview</body></html>"),
    }),
    /does not advertise a preview image/,
  );

  await assert.rejects(
    resolveCoverImage("https://example.com/missing-7.jpg", {
      fetchImpl: async () => new Response(null, { status: 404 }),
    }),
    /HTTP 404/,
  );
});

test("a redirect cannot smuggle the request to a private host", async () => {
  await assert.rejects(
    resolveCoverImage("https://example.com/redirect-8", {
      fetchImpl: async () =>
        new Response(null, {
          status: 302,
          headers: { location: "http://169.254.169.254/latest/meta-data" },
        }),
    }),
    CoverImageError,
  );
});

test("the cover field is resolved and unresolvable links are kept with a warning", async () => {
  const resolved = await resolveCoverImageField(
    { title: "A post", coverImageUrl: "https://pin.it/short-9" },
    {
      fetchImpl: async () =>
        htmlResponse('<meta property="og:image" content="https://i.pinimg.com/736x/9.jpg">'),
    },
  );
  assert.equal(resolved.warning, null);
  assert.equal(resolved.body.coverImageUrl, "https://i.pinimg.com/736x/9.jpg");
  assert.equal(resolved.body.title, "A post");

  const failed = await resolveCoverImageField(
    { title: "A post", coverImageUrl: "https://pin.it/bad-11" },
    {
      fetchImpl: async () => htmlResponse("<html><body>No preview</body></html>"),
    },
  );
  assert.match(failed.warning, /does not advertise a preview image/);
  assert.equal(failed.body.coverImageUrl, "https://pin.it/bad-11");

  const empty = { coverImageUrl: "" };
  assert.equal((await resolveCoverImageField(empty)).body, empty);
  assert.equal((await resolveCoverImageField(empty)).warning, null);

  const missing = { title: "No cover" };
  assert.equal((await resolveCoverImageField(missing)).body, missing);

  const local = { coverImageUrl: "/hero-banner.webp" };
  assert.equal((await resolveCoverImageField(local)).body, local);
  assert.equal((await resolveCoverImageField(local)).warning, null);
});
