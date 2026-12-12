import assert from "node:assert/strict";
import test from "node:test";

import {
  ImageSearchError,
  normalizeImageQuery,
  normalizeOpenverseResults,
  parseImageSearchLimit,
  searchPublicDomainImages,
} from "../src/lib/images/openverse.ts";

test("image queries are trimmed and bounded", () => {
  assert.equal(normalizeImageQuery("  royal   enfield  "), "royal enfield");
  assert.equal(normalizeImageQuery("a"), null);
  assert.equal(normalizeImageQuery("x".repeat(81)), null);
  assert.equal(normalizeImageQuery("bad\nquery"), null);
  assert.equal(normalizeImageQuery(null), null);
});

test("image search limit parameter is validated and capped at 20", () => {
  assert.equal(parseImageSearchLimit(null), 20);
  assert.equal(parseImageSearchLimit(""), 20);
  assert.equal(parseImageSearchLimit("12"), 12);
  assert.equal(parseImageSearchLimit("20"), 20);
  assert.equal(parseImageSearchLimit("0"), null);
  assert.equal(parseImageSearchLimit("21"), null);
  assert.equal(parseImageSearchLimit("abc"), null);
});

test("results keep only https images and label the licence", () => {
  const images = normalizeOpenverseResults({
    results: [
      {
        id: "one",
        title: "  A pass  ",
        url: "https://example.test/photo.jpg",
        thumbnail: "http://example.test/thumb.jpg",
        creator: "A Rider",
        license: "cc0",
        license_url: "https://creativecommons.org/publicdomain/zero/1.0/",
        foreign_landing_url: "https://example.test/page",
        source: "flickr",
        width: "1600",
        height: 900,
      },
      { id: "two", url: "http://example.test/insecure.jpg" },
      { id: "three" },
    ],
  });

  assert.equal(images.length, 1);
  assert.equal(images[0].title, "A pass");
  assert.equal(images[0].license, "CC0");
  // A plain-http thumbnail falls back to the https original.
  assert.equal(images[0].thumbnail, "https://example.test/photo.jpg");
  assert.equal(images[0].width, 1600);
  assert.equal(images[0].height, 900);
});

test("anonymous searches never exceed the 20-image page size", async () => {
  const requests = [];
  const fetchImpl = async (url) => {
    requests.push(String(url));
    return Response.json({ results: [] });
  };

  await searchPublicDomainImages("anonymous cap check", {
    limit: 40,
    fetchImpl,
  });

  assert.equal(requests.length, 1);
  const sent = new URL(requests[0]);
  assert.equal(sent.searchParams.get("page_size"), "20");
  assert.equal(sent.searchParams.get("license"), "cc0,pdm");
  assert.equal(sent.searchParams.get("mature"), "false");
});

test("repeat searches are served from the in-process cache", async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return Response.json({ results: [] });
  };

  await searchPublicDomainImages("cache check", { fetchImpl });
  await searchPublicDomainImages("cache check", { fetchImpl });

  assert.equal(calls, 1);
});

test("an upstream refusal surfaces as an ImageSearchError", async () => {
  const fetchImpl = async () => new Response("nope", { status: 401 });

  await assert.rejects(
    () => searchPublicDomainImages("refusal check", { fetchImpl }),
    (error) => error instanceof ImageSearchError && error.status === 502,
  );
});
