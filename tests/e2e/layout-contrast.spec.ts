import { test, expect } from "@playwright/test";

const HEADER_GUTTER_ROUTES = [
  "/",
  "/posts",
  "/wiki",
  "/destinations",
  "/join",
  "/maintenance",
  "/maintenance/garages",
  "/maintenance/manuals",
  "/rides",
  "/contact",
];

for (const viewport of [
  { width: 1265, height: 720 },
  { width: 390, height: 844 },
]) {
  test(`page h1 left edge stays aligned across routes at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    let baselineLeft: number | null = null;
    for (const path of HEADER_GUTTER_ROUTES) {
      await page.goto(path);
      const h1 = page.getByRole("heading", { level: 1 }).first();
      await expect(h1).toBeVisible();
      const box = await h1.boundingBox();
      expect(box, `${path} h1 bounding box`).not.toBeNull();
      const left = Math.round(box!.x);
      if (baselineLeft === null) {
        baselineLeft = left;
      } else {
        expect(
          Math.abs(left - baselineLeft),
          `${path} h1 left (${left}px) drifted from / (${baselineLeft}px) at ${viewport.width}px`,
        ).toBeLessThanOrEqual(1);
      }
    }
  });
}

test("light-mode hero heading, lead copy and primary CTA meet WCAG AA 4.5:1 contrast", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  const ratios = await page.evaluate(() => {
    function parseColor(cssColor: string): [number, number, number] {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    }
    function luminance([r, g, b]: [number, number, number]): number {
      const linear = [r, g, b].map((channel) => {
        const s = channel / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    }
    function contrast(fg: string, bg: string): number {
      const l1 = luminance(parseColor(fg));
      const l2 = luminance(parseColor(bg));
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    const bg = getComputedStyle(document.body).backgroundColor;
    const h1 = document.querySelector("h1");
    const muted = Array.from(document.querySelectorAll("p")).find((el) =>
      el.textContent?.includes("Every motorcycle and riding pace welcome"),
    );
    const primaryCta = Array.from(document.querySelectorAll("a")).find((el) =>
      el.textContent?.includes("Plan a ride"),
    );
    return {
      eyebrow: h1 ? contrast(getComputedStyle(h1).color, bg) : 0,
      muted: muted ? contrast(getComputedStyle(muted).color, bg) : 0,
      cta: primaryCta
        ? contrast(
            getComputedStyle(primaryCta).color,
            getComputedStyle(primaryCta).backgroundColor,
          )
        : 0,
    };
  });

  expect(ratios.eyebrow).toBeGreaterThanOrEqual(4.5);
  expect(ratios.muted).toBeGreaterThanOrEqual(4.5);
  expect(ratios.cta).toBeGreaterThanOrEqual(4.5);
});

test("wiki WhatsApp guide does not link through tinyurl", async ({ page }) => {
  await page.goto("/wiki/whatsapp");
  await expect(page.locator('a[href*="tinyurl.com"]')).toHaveCount(0);
  await expect(page.locator('a[href="/join"]').first()).toBeVisible();
});
