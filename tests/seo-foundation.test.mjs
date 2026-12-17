import assert from "node:assert/strict";
import test from "node:test";

process.env.NEXT_PUBLIC_SITE_URL = "https://example.test";

const ORIGIN = "https://example.test";

const {
  ORGANIZATION_ID,
  WEBSITE_ID,
  faqItemsJsonLd,
  faqPageFromHtmlJsonLd,
  guideArticleJsonLd,
  itemListJsonLd,
  jsonLdScript,
  organizationJsonLd,
  profilePageJsonLd,
  rideEventJsonLd,
  websiteJsonLd,
  workshopsJsonLd,
} = await import("../src/lib/seo/jsonld.ts");
const { llmsFullTxt, llmsTxt, postMarkdown, wikiGuideMarkdown } = await import(
  "../src/lib/seo/content-mirrors.ts"
);
const { INDEXNOW_KEY, indexNowPayload, submitUrls } = await import(
  "../src/lib/seo/indexnow.ts"
);

const guide = {
  slug: "group-rides",
  title: "Group rides",
  summary: "How a first group ride works, from the meeting point to the last turn.",
  attribution: "Adapted from the r/BangaloreBikes wiki.",
  sections: [
    {
      id: "before",
      title: "Before the ride",
      paragraphs: ["Arrive with a full tank and a working tail light."],
      items: ["Bring water", "Wear a helmet"],
    },
  ],
  sources: [{ label: "The wiki page", url: "https://www.reddit.com/r/bangalorebikes/" }],
};

const post = {
  id: "post-1",
  slug: "nandi-hills-at-dawn",
  title: "Nandi Hills at dawn",
  summary: "What the climb is like before the traffic arrives.",
  bodyMd: "## The climb\n\nLeave at 5am.\n\n- Carry a jacket",
  bodyHtml: "<h2>The climb</h2>",
  coverImageUrl: null,
  tags: ["rides", "routes"],
  authorId: "user-1",
  status: "published",
  publishedAt: "2026-11-01T00:00:00.000Z",
  createdAt: "2026-10-30T00:00:00.000Z",
  updatedAt: "2026-11-02T00:00:00.000Z",
  version: 2,
  moderationNote: null,
  author: { handle: "rider", displayName: "A Rider", avatarUrl: null },
};

test("organization describes only verifiable profiles", () => {
  const data = organizationJsonLd();
  assert.equal(data["@type"], "Organization");
  assert.equal(data["@id"], `${ORIGIN}/#organization`);
  assert.equal(data["@id"], ORGANIZATION_ID);
  assert.equal(data.url, ORIGIN);
  assert.ok(data.sameAs.includes("https://www.reddit.com/r/bangalorebikes/"));
  assert.equal(data.aggregateRating, undefined);
});

test("website links to the organization as publisher", () => {
  const data = websiteJsonLd();
  assert.equal(data["@type"], "WebSite");
  assert.equal(data["@id"], WEBSITE_ID);
  assert.deepEqual(data.publisher, { "@id": ORGANIZATION_ID });
  assert.equal(data.potentialAction, undefined);
});

test("guide article carries no invented social proof", () => {
  const data = guideArticleJsonLd(guide, { dateModified: "2026-11-17" });
  assert.equal(data["@type"], "Article");
  assert.equal(data.url, `${ORIGIN}/wiki/group-rides`);
  assert.deepEqual(data.isPartOf, { "@id": WEBSITE_ID });
  assert.equal(data.dateModified, "2026-11-17");
  assert.ok(data.wordCount > 0);
  assert.match(data.timeRequired, /^PT\d+M$/);
  assert.equal(data.aggregateRating, undefined);
  assert.equal(data.review, undefined);
});

test("item list numbering starts at one and matches the array", () => {
  const data = itemListJsonLd({
    name: "Handbook",
    path: "/wiki",
    items: [
      { name: "One", path: "/wiki/one" },
      { name: "Two", path: "/wiki/two" },
    ],
  });
  assert.equal(data.numberOfItems, 2);
  assert.deepEqual(
    data.itemListElement.map((item) => item.position),
    [1, 2],
  );
  assert.equal(data.itemListElement[1].url, `${ORIGIN}/wiki/two`);
});

test("json-ld serialisation cannot close its script tag", () => {
  const serialised = jsonLdScript({ title: "</script><script>alert(1)</script>" });
  assert.ok(!serialised.includes("</script>"));
  assert.ok(serialised.includes("\\u003c/script"));
});

test("llms.txt lists every guide once with a working URL", () => {
  const text = llmsTxt({ origin: ORIGIN, guides: [guide] });
  assert.match(text, /^# Bangalore Bikes/);
  const occurrences = text.split(`${ORIGIN}/wiki/${guide.slug})`).length - 1;
  assert.equal(occurrences, 1);
  assert.ok(text.includes(`${ORIGIN}/md/wiki/${guide.slug}`));
  assert.ok(text.includes(guide.summary));
  assert.ok(text.includes(`${ORIGIN}/sitemap.xml`));
});

test("wiki markdown mirror is front matter plus the visible sections", () => {
  const markdown = wikiGuideMarkdown(guide, { origin: ORIGIN });
  assert.ok(markdown.startsWith("---\n"));
  assert.ok(markdown.includes(`canonical: ${ORIGIN}/wiki/group-rides`));
  assert.ok(markdown.includes("## Before the ride"));
  assert.ok(markdown.includes("- Bring water"));
  assert.ok(markdown.includes("[The wiki page](https://www.reddit.com/r/bangalorebikes/)"));
});

test("post markdown mirror keeps the stored body verbatim", () => {
  const markdown = postMarkdown(post, { origin: ORIGIN });
  assert.ok(markdown.includes(post.bodyMd.trim()));
  assert.ok(markdown.includes(`canonical: ${ORIGIN}/posts/${post.slug}`));
  assert.ok(markdown.includes("author: A Rider"));
});

test("indexnow payload keeps only same-host urls and dedupes", () => {
  const payload = indexNowPayload(
    [
      `${ORIGIN}/posts/a`,
      `${ORIGIN}/posts/a`,
      "https://elsewhere.test/posts/b",
      "not a url",
    ],
    { origin: ORIGIN },
  );
  assert.ok(payload);
  assert.equal(payload.host, "example.test");
  assert.equal(payload.key, INDEXNOW_KEY);
  assert.equal(payload.keyLocation, `${ORIGIN}/${INDEXNOW_KEY}.txt`);
  assert.deepEqual(payload.urlList, [`${ORIGIN}/posts/a`]);
});

test("indexnow payload is null when nothing is eligible", () => {
  assert.equal(indexNowPayload(["https://elsewhere.test/a"], { origin: ORIGIN }), null);
  assert.equal(indexNowPayload([], { origin: ORIGIN }), null);
});

test("indexnow never submits outside production", async () => {
  let called = false;
  const fakeFetch = async () => {
    called = true;
    return new Response(null, { status: 200 });
  };
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "test";
  try {
    assert.equal(
      await submitUrls([`${ORIGIN}/posts/a`], { origin: ORIGIN, fetchImpl: fakeFetch }),
      false,
    );
    assert.equal(called, false);
  } finally {
    process.env.NODE_ENV = previous;
  }
});

test("ride event, profile page, FAQPage, and llms-full.txt emit valid structured data", () => {
  const event = rideEventJsonLd({
    slug: "nandi-sunday",
    title: "Nandi Sunday ride",
    description: "Meet at Hebbal",
    startsAt: "2035-01-20T06:00:00+05:30",
    endsAt: "2035-01-20T10:00:00+05:30",
    meetingPoint: "Hebbal",
    destination: "Nandi Hills",
    distanceKm: 60,
    organizer: "Ride Lead",
    experience: "Beginner friendly",
    redditUrl: "https://www.reddit.com/r/bangalorebikes/comments/abc123/test/",
    updatedAt: "2026-11-23T00:00:00Z",
    confirmed: true,
    status: "scheduled",
  });
  assert.equal(event["@type"], "SportsEvent");
  assert.equal(event.eventStatus, "https://schema.org/EventScheduled");

  const profile = profilePageJsonLd({
    handle: "arjun",
    displayName: "Arjun",
    bio: "Sunday rider",
    avatarUrl: null,
    createdAt: "2026-11-01T00:00:00.000Z",
  });
  assert.equal(profile["@type"], "ProfilePage");
  assert.equal(profile.mainEntity.alternateName, "@arjun");

  const faq = faqPageFromHtmlJsonLd(
    '<section data-faq=""><details><summary>Helmet required?</summary><p>Yes, full face.</p></details></section>',
    `${ORIGIN}/posts/nandi`,
  );
  assert.equal(faq?.["@type"], "FAQPage");
  assert.equal(faq?.mainEntity?.[0]?.name, "Helmet required?");

  const full = llmsFullTxt({
    origin: ORIGIN,
    guides: [guide],
    destinationCount: 109,
    posts: [{ slug: post.slug, title: post.title, summary: post.summary, publishedAt: post.publishedAt }],
  });
  assert.ok(full.includes("# Bangalore Bikes — Complete Community Reference"));
  assert.ok(full.includes("Group rides"));
  assert.ok(full.includes(post.title));
});

const { ogImageUrl, verifyOgSignature } = await import("../src/lib/seo/og.ts");
const { filterCollectionPlaces, getRouteCollection, ROUTE_COLLECTIONS } = await import(
  "../src/lib/destinations/collections.ts"
);

test("og image URLs carry HMAC signatures and reject unsigned or tampered inputs", () => {
  const secret = "test-og-signing-secret";
  const signed = ogImageUrl(
    {
      title: "Nandi Hills at dawn",
      subtitle: "Early roll-out from Hebbal",
      kind: "Rider post",
    },
    { secret, origin: ORIGIN },
  );
  const parsed = new URL(signed);
  assert.equal(parsed.pathname, "/og");
  const sig = parsed.searchParams.get("sig");
  assert.ok(sig && sig.length >= 20);

  assert.equal(
    verifyOgSignature(
      {
        title: parsed.searchParams.get("title"),
        subtitle: parsed.searchParams.get("subtitle"),
        kind: parsed.searchParams.get("kind"),
        sig,
      },
      { secret },
    ),
    true,
  );
  assert.equal(
    verifyOgSignature(
      {
        title: "Tampered headline",
        subtitle: parsed.searchParams.get("subtitle"),
        kind: parsed.searchParams.get("kind"),
        sig,
      },
      { secret },
    ),
    false,
  );
  assert.equal(
    verifyOgSignature(
      {
        title: parsed.searchParams.get("title"),
        subtitle: parsed.searchParams.get("subtitle"),
        kind: parsed.searchParams.get("kind"),
        sig: null,
      },
      { secret },
    ),
    false,
  );
  assert.equal(
    verifyOgSignature(
      { title: "No secret in prod", subtitle: "", kind: "", sig },
      { secret: "", vercelEnv: "production" },
    ),
    false,
  );
});

test("organizationGeo and workshopsJsonLd describe Bengaluru entities cleanly", () => {
  const org = organizationJsonLd();
  assert.equal(org.location.geo.latitude, 12.9716);
  assert.equal(org.location.geo.longitude, 77.5946);
  const list = workshopsJsonLd([
    {
      slug: "sample-garage",
      name: "Sample Garage",
      area: "East / Whitefield",
      summary: "Community-reviewed KTM and Himalayan servicing.",
      specialities: ["KTM", "Himalayan"],
      mapUrl: "https://maps.google.com/?q=Whitefield",
    },
  ]);
  assert.equal(list["@type"], "ItemList");
  assert.equal(list.numberOfItems, 1);
  assert.equal(list.itemListElement[0].item["@type"], "MotorcycleRepair");
  assert.equal(list.itemListElement[0].item.address.addressLocality, "Bengaluru");
  assert.equal(list.itemListElement[0].item.aggregateRating, undefined);

  const faq = faqItemsJsonLd(
    [{ question: "Best rides?", answer: "Nandi Hills and Skandagiri." }],
    `${ORIGIN}/`,
  );
  assert.equal(faq["@type"], "FAQPage");
  assert.equal(faq.mainEntity.length, 1);

  const digest = llmsTxt({
    origin: ORIGIN,
    guides: [guide],
    destinations: [{ id: "coorg", name: "Coorg", distanceKm: 212, kind: "viewpoint" }],
    workshops: [{ slug: "shop-a", name: "Shop A", area: "East / Whitefield", specialities: ["KTM"] }],
  });
  assert.ok(digest.includes(`${ORIGIN}/destinations/coorg`));
  assert.ok(digest.includes(`${ORIGIN}/maintenance/garages/shop-a`));
  assert.ok(digest.includes(`${ORIGIN}/routes/under-100-km`));

  assert.equal(ROUTE_COLLECTIONS.length, 6);
  const shortCol = getRouteCollection("under-100-km");
  assert.ok(shortCol);
  const filtered = filterCollectionPlaces(shortCol, [
    { id: "nandi", name: "Nandi", kind: "viewpoint", distanceKm: 60, href: "/destinations/nandi" },
    { id: "coorg", name: "Coorg", kind: "viewpoint", distanceKm: 212, href: "/destinations/coorg" },
  ]);
  assert.deepEqual(
    filtered.map((item) => item.id),
    ["nandi"],
  );
});
