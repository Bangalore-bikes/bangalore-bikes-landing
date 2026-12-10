import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

import { requireModerator } from "../src/lib/auth/guards.ts";
import { insertUser } from "../src/lib/auth/repository.ts";
import { createAuthService } from "../src/lib/auth/service.ts";
import { SESSION_COOKIE } from "../src/lib/auth/session.ts";
import { migratePosts } from "../src/lib/posts/migrate.ts";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const execute = async ({ sql, args = [] }) => {
    const stmt = db.prepare(sql);
    if (stmt.columns().length) return { rows: stmt.all(...args) };
    const result = stmt.run(...args);
    return { rows: [], rowsAffected: Number(result.changes) };
  };
  const client = {
    execute,
    async batch(statements) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const out = [];
        for (const s of statements) out.push(await execute(s));
        db.exec("COMMIT");
        return out;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
  return client;
}

test("admin and moderation APIs require a signed-in moderator account", async (t) => {
  const client = setup(t);
  await migratePosts(client);

  const anon = await requireModerator(
    new Request("https://example.test/api/admin/content/articles"),
    client,
  );
  assert.equal(anon.ok, false);
  assert.equal(anon.status, 401);

  const service = createAuthService({
    client,
    mail: { configured: false, async send() {} },
    baseUrl: "https://example.test",
  });
  const rider = await insertUser(client, {
    email: "rider@example.test",
    passwordHash: await (await import("../src/lib/auth/password.ts")).hashPassword(
      "long test passphrase",
    ),
    handle: "plain-rider",
    displayName: "Plain Rider",
    createdAt: new Date().toISOString(),
  });
  await client.execute({
    sql: "UPDATE users SET email_verified_at = ? WHERE id = ?",
    args: [new Date().toISOString(), rider.id],
  });
  const riderLogin = await service.logIn({
    email: "rider@example.test",
    password: "long test passphrase",
  });
  const riderGuard = await requireModerator(
    new Request("https://example.test/api/admin/content/articles", {
      headers: { Cookie: `${SESSION_COOKIE}=${riderLogin.session}` },
    }),
    client,
  );
  assert.equal(riderGuard.ok, false);
  assert.equal(riderGuard.status, 403);

  await client.execute({
    sql: "UPDATE users SET role = 'moderator' WHERE id = ?",
    args: [rider.id],
  });
  const modGuard = await requireModerator(
    new Request("https://example.test/api/admin/content/articles", {
      headers: { Cookie: `${SESSION_COOKIE}=${riderLogin.session}` },
    }),
    client,
  );
  assert.equal(modGuard.ok, true);
});
