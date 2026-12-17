import { test, expect, type Page } from "@playwright/test";
import { generateSync } from "otplib";

const password = "Playwright fixture passphrase 2026";

test("verification links sign in and reset links rotate the password once", async ({
  page,
  request,
}) => {
  await page.goto("/verify?token=fixture-token-verify");
  await expect(page).toHaveURL("/drafts");
  const password = "Reset Playwright fixture passphrase";
  await page.goto("/reset?token=fixture-token-reset");
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page).toHaveURL("/login");
  expect(
    (
      await request.post("/api/account/reset-complete", {
        data: { token: "fixture-token-reset", password },
      })
    ).status(),
  ).toBe(400);
  await page
    .getByLabel("Email", { exact: true })
    .fill("verify-rider@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/drafts");
});

test("authenticator setup requires a second factor at the next sign-in", async ({
  page,
}) => {
  await signIn(page, "mfa-rider", "/account/security");
  await page.getByLabel("Current password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const code = page.getByLabel("Code from your authenticator");
  await expect(code).toBeVisible();
  const secret = await page.locator("p.select-all").innerText();
  await code.fill(generateSync({ secret }));
  await page.getByRole("button", { name: "Enable authenticator" }).click();
  const recoveryCodes = page
    .getByRole("list", { name: "Single-use recovery codes" })
    .getByRole("listitem");
  await expect(recoveryCodes).toHaveCount(10);
  const recoveryCode = await recoveryCodes.first().innerText();
  await page.getByRole("link", { name: "Sign in again" }).click();
  await page
    .getByLabel("Email", { exact: true })
    .fill("mfa-rider@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await submit.click();
  await page.getByLabel("Authenticator or recovery code").fill(recoveryCode);
  await submit.click();
  await expect(page).toHaveURL("/account/security");
  await expect(page.getByText(/9 recovery codes remain/)).toBeVisible();
});

async function signIn(page: Page, handle: string, next: string) {
  await page.goto("/login?next=" + encodeURIComponent(next));
  await page
    .getByLabel("Email", { exact: true })
    .fill(handle + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(next);
}

test("author reviews an export, submits, and a moderator publishes it", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  await signIn(page, "ride-author", "/write");
  await page
    .getByLabel("Title", { exact: true })
    .fill("Sunday breakfast ride from Hebbal");
  await page
    .getByLabel("Summary", { exact: true })
    .fill(
      "Confirmed timing and meetup instructions for a Sunday breakfast ride with the Bangalore Bikes community.",
    );
  await page.getByText("Import from WhatsApp", { exact: true }).click();
  const upload = page.getByLabel("WhatsApp text export");
  await upload.setInputFiles({
    name: "export.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("fixture"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "Choose the .txt export" }),
  ).toBeVisible();
  const outgoing: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") outgoing.push(request.postData() ?? "");
  });
  await upload.setInputFiles({
    name: "announcements.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "23/11/26, 06:15 - Organizer: Meet at Hebbal at 7. Call 90000 00000.\nBring water.\n23/11/26, 06:16 - Rider: Private-subgroup-only details.",
    ),
  });
  await page.getByRole("checkbox", { name: /Meet at Hebbal/ }).check();
  await page.getByRole("button", { name: "Review selection" }).click();
  const review = page.getByLabel("Review imported text");
  await expect(review).toHaveValue(
    "Meet at Hebbal at 7. Call 90000 00000.\nBring water.",
  );
  expect(outgoing).toEqual([]);
  await review.fill("Meet at Hebbal at 7. Bring water.");
  await page
    .getByRole("button", { name: "Add reviewed text to draft" })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Post body" }),
  ).toContainText("Meet at Hebbal at 7. Bring water.");
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("dialog", { name: "Post preview" })).toContainText(
    "Meet at Hebbal at 7.",
  );
  await page.getByRole("button", { name: "Back to editor" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page).toHaveURL("/drafts");
  await expect(
    page.getByText("Sunday breakfast ride from Hebbal", { exact: true }),
  ).toBeVisible();
  expect(outgoing.join("\n")).not.toMatch(
    /90000|Private-subgroup-only|Organizer/,
  );
  await page.goto("/moderation");
  await expect(
    page.getByRole("heading", { name: "Moderators only" }),
  ).toBeVisible();

  const moderator = await browser.newContext({ baseURL });
  try {
    const reviewPage = await moderator.newPage();
    await signIn(reviewPage, "ride-moderator", "/moderation");
    await expect(
      reviewPage.getByText("Sunday breakfast ride from Hebbal", {
        exact: true,
      }),
    ).toBeVisible();
    await reviewPage
      .getByRole("button", { name: "Approve and publish" })
      .click();
    await expect(
      reviewPage.getByText("Sunday breakfast ride from Hebbal", {
        exact: true,
      }),
    ).toHaveCount(0);
    await reviewPage.goto("/admin");
    await expect(reviewPage.getByRole("heading", { name: "Content admin" })).toBeVisible();
    await reviewPage.goto("/moderation");
    await reviewPage.getByRole("button", { name: "Make moderator" }).first().click();
    await expect(reviewPage.getByRole("button", { name: "Remove moderator" }).first()).toBeVisible();
    await reviewPage.getByRole("button", { name: "Remove moderator" }).first().click();
  } finally {
    await moderator.close();
  }
  await page.goto("/notifications");
  await expect(
    page.getByText(/Sunday breakfast ride from Hebbal/),
  ).toBeVisible();
  await page.goto("/posts/sunday-breakfast-ride-from-hebbal");
  await expect(
    page.getByRole("heading", { name: "Sunday breakfast ride from Hebbal" }),
  ).toBeVisible();
  await expect(
    page.getByText("Meet at Hebbal at 7. Bring water."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Found this useful" }).click();
  await expect(page.getByRole("button", { name: /Marked useful/ })).toContainText("(1)");
  await expect(page.locator("svg .mo-always").first()).toBeVisible();
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /^Comments/ }) })
    .getByRole("textbox")
    .fill("Thanks for the clear meetup details.");
  await page.getByRole("button", { name: /post comment/i }).click();
  await expect(
    page.getByText("Thanks for the clear meetup details."),
  ).toBeVisible();

  // Profile page, bike flair, bike photo URL, rich text edit, and post deletion
  await page.goto("/account/profile");
  await page.getByLabel("Motorcycle flair", { exact: true }).fill("2024 Himalayan 450");
  await page.getByLabel("Bengaluru area (optional)", { exact: true }).fill("Indiranagar");
  await page
    .getByLabel("Bike or garage photo URL (optional)", { exact: true })
    .fill("https://images.example.test/himalayan.jpg");
  await page.getByLabel("Bio", { exact: true }).fill("Early morning Nandi rider.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.getByRole("link", { name: "View public profile" }).click();
  await expect(page).toHaveURL("/writers/ride-author");
  await expect(page.getByText("Early morning Nandi rider.")).toBeVisible();
  await expect(page.getByText("Rides: 2024 Himalayan 450")).toBeVisible();
  await expect(page.locator("svg .mo-always").first()).toBeVisible();

  // Client-side route navigation keeps Redux viewer signed in without a login prompt flash
  await page.getByRole("link", { name: "Maintenance", exact: true }).click();
  await expect(page).toHaveURL("/maintenance");
  await expect(page.getByRole("link", { name: "Log in", exact: true })).toHaveCount(0);

  // Bengaluru workshop review flow (including optional garage photo URL)
  await page.getByRole("link", { name: /workshop directory/i }).click();
  await expect(page).toHaveURL("/maintenance/garages");
  await page
    .getByLabel("Garage or bike service photo URL (optional)", { exact: true })
    .fill("https://images.example.test/workshop-bay.jpg");
  await page
    .getByLabel("What work was done and how was it?", { exact: true })
    .fill("Clean periodic service, checked chain tension and brakes transparently.");
  await page.getByRole("button", { name: "Post workshop review" }).click();
  await expect(
    page.getByText("Clean periodic service, checked chain tension and brakes transparently."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).first().click();
  await expect(
    page.getByText("Clean periodic service, checked chain tension and brakes transparently."),
  ).toHaveCount(0);

  // Rider-created ride (with optional cover photo URL) and RSVP flow
  await page.goto("/rides/new");
  await page.getByLabel("Ride title", { exact: true }).fill("Sunday DD Hills Test Run");
  await page.getByLabel("Roll-out time (IST)", { exact: true }).fill("2035-03-10T05:30");
  await page.getByLabel("Estimated wrap-up (IST)", { exact: true }).fill("2035-03-10T10:00");
  await page.getByLabel("Meeting point", { exact: true }).fill("Hebbal Esteem Mall");
  await page.getByLabel("Destination", { exact: true }).fill("DD Hills");
  await page
    .getByLabel("Route or bike photo URL (optional)", { exact: true })
    .fill("https://images.example.test/dd-hills.jpg");
  await page
    .getByLabel("Plan, stops & gear requirements", { exact: true })
    .fill("Carry full riding gear, water, and tank up before Hebbal.");
  await page.getByRole("button", { name: "Publish ride" }).click();
  await expect(page).toHaveURL(/\/rides\/sunday-dd-hills-test-run/);
  await page.getByRole("button", { name: "I'm in" }).click();
  await expect(page.getByText("1 going")).toBeVisible();
  await page.getByRole("button", { name: "Delete ride" }).click();
  await expect(page).toHaveURL("/rides");

  await page.goto("/posts/sunday-breakfast-ride-from-hebbal");
  await expect(
    page.locator("header").getByRole("button", { name: "Delete" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page).toHaveURL(/\/write\?id=/);
  await page
    .getByRole("textbox", { name: "Post body" })
    .fill("Meet at Hebbal at 7. Bring water and spare tubes.");
  await page.getByRole("button", { name: "Save & publish" }).click();
  await expect(page).toHaveURL("/drafts");
  await expect(page.getByText(/10 words/)).toBeVisible();

  await page
    .getByRole("button", { name: "Delete Sunday breakfast ride from Hebbal" })
    .click();
  await page.getByRole("button", { name: "Delete post" }).click();
  await expect(
    page.getByText("Sunday breakfast ride from Hebbal", { exact: true }),
  ).toHaveCount(0);
});

test("password change revokes the session and allows sign-in with the new password", async ({
  page,
}) => {
  await signIn(page, "security-rider", "/account/security");
  await page.getByLabel("Current password", { exact: true }).fill(password);
  const newPassword = "Updated Playwright fixture passphrase";
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page
    .getByRole("button", { name: "Change password and sign out" })
    .click();
  await page.getByRole("link", { name: "Sign in again" }).click();
  await page
    .getByLabel("Email", { exact: true })
    .fill("security-rider@example.test");
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/account/security");
});

test("signed-in navbar state persists across route navigation without refetching session or flashing Log in", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, "ride-author", "/");
  await expect(page.getByRole("button", { name: /Ride Author/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toHaveCount(0);

  let meRequests = 0;
  page.on("request", (req) => {
    if (new URL(req.url()).pathname === "/api/account/me") {
      meRequests += 1;
    }
  });

  const nav = page.getByRole("navigation", { name: "Primary" });
  for (const label of ["Destinations", "Maintenance", "Rides", "Bangalore Bikes"]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByRole("button", { name: /Ride Author/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toHaveCount(0);
  }
  expect(meRequests).toBe(0);
});
