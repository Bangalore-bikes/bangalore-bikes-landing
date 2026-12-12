import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import {
  insertEmailToken,
  insertUser,
  markEmailVerified,
} from "../src/lib/auth/repository.ts";
import { hashPassword } from "../src/lib/auth/password.ts";
import { hashToken } from "../src/lib/auth/tokens.ts";
import { createContentStore } from "../src/lib/content-store.ts";
import { migratePosts } from "../src/lib/posts/migrate.ts";
import { toStoreClient } from "../src/lib/sql-client.ts";

const dir = mkdtempSync(join(tmpdir(), "bb-playwright-"));
const databaseUrl = pathToFileURL(join(dir, "fixtures.db")).href;
let child;
try {
  const db = createClient({ url: databaseUrl });
  try {
    const client = toStoreClient(db);
    const store = createContentStore(client);
    await store.migrate();
    await store.seedOnce(
      {
        rides: [
          {
            id: "test-breakfast-ride",
            published: true,
            data: {
              slug: "test-breakfast-ride",
              title: "Test breakfast ride",
              description: "A fixture used only in automated tests.",
              startsAt: "2035-01-20T06:00:00+05:30",
              endsAt: "2035-01-20T10:00:00+05:30",
              meetingPoint: "Test meeting point",
              destination: "Test destination",
              distanceKm: 40,
              organizer: "Test organizer",
              experience: "Discuss pace with the organizer",
              redditUrl:
                "https://www.reddit.com/r/bangalorebikes/comments/test/test_ride/",
              updatedAt: "2026-11-23T00:00:00Z",
              confirmed: true,
              status: "scheduled",
            },
          },
        ],
      },
      "playwright",
    );
    await migratePosts(client);
    for (const [handle, displayName, role] of [
      ["ride-author", "Ride Author", "rider"],
      ["ride-moderator", "Ride Moderator", "moderator"],
      ["security-rider", "Security Rider", "rider"],
      ["mfa-rider", "MFA Rider", "rider"],
      ["verify-rider", "Verify Rider", "rider"],
    ]) {
      const now = new Date().toISOString();
      const user = await insertUser(client, {
        email: handle + "@example.test",
        displayName,
        handle,
        role,
        createdAt: now,
        passwordHash: await hashPassword("Playwright fixture passphrase 2026"),
      });
      if (handle === "verify-rider") {
        for (const purpose of ["verify", "reset"]) {
          await insertEmailToken(client, {
            userId: user.id,
            purpose,
            tokenHash: hashToken("fixture-token-" + purpose),
            createdAt: now,
            expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          });
        }
      } else {
        await markEmailVerified(client, user.id, now, role);
      }
    }
  } finally {
    db.close();
  }
  child = spawn(
    process.execPath,
    [
      fileURLToPath(
        new URL("../node_modules/next/dist/bin/next", import.meta.url),
      ),
      "start",
      "-p",
      "3117",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        TURSO_DATABASE_URL: databaseUrl,
        TURSO_AUTH_TOKEN: "",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3117",
        NEXT_TELEMETRY_DISABLED: "1",
        VERCEL_ENV: "preview",
        AUTH_ENCRYPTION_KEY: "a6".repeat(32),
        WHATSAPP_INVITE_URL:
          "https://chat.whatsapp.com/FixtureInviteForAutomatedTests",
        ADMIN_EMAILS: "",
        BREVO_SMTP_KEY: "",
        BREVO_SMTP_LOGIN: "",
        RESEND_API_KEY: "",
        MAIL_FROM: "",
      },
    },
  );
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => child.kill());
  }
  process.exitCode = await new Promise((resolve, reject) => {
    child.once("exit", (code) => resolve(code ?? 0));
    child.once("error", reject);
  });
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
