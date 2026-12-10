import assert from "node:assert/strict";
import test from "node:test";
import { createMailer } from "../src/lib/mail.ts";

test("Brevo SMTP uses authenticated STARTTLS and sends the configured sender", async () => {
  let config;
  let delivered;
  const mail = createMailer(
    {
      BREVO_SMTP_LOGIN: "login@smtp-brevo.com",
      BREVO_SMTP_KEY: "test-only-key",
      MAIL_FROM: "Bikes <sender@example.com>",
    },
    {
      createTransport(options) {
        config = options;
        return {
          async sendMail(message) {
            delivered = message;
          },
        };
      },
    },
  );
  assert.equal(mail.configured, true);
  await mail.send({
    to: "rider@example.com",
    subject: "Verify",
    text: "A <private> confirmation link.",
  });
  assert.equal(config.host, "smtp-relay.brevo.com");
  assert.equal(config.port, 587);
  assert.equal(config.requireTLS, true);
  assert.equal(config.auth.user, "login@smtp-brevo.com");
  assert.equal(delivered.from, "Bikes <sender@example.com>");
  assert.equal(delivered.to, "rider@example.com");
  assert.match(delivered.html, /&lt;private&gt;/);
});

test("a partial SMTP configuration does not pretend mail is available", () => {
  assert.equal(
    createMailer({ BREVO_SMTP_KEY: "test", MAIL_FROM: "sender@example.com" })
      .configured,
    false,
  );
});

test("SMTP failures log only transport codes and hide credentials", async (t) => {
  const logged = [];
  t.mock.method(console, "error", (...args) => logged.push(args));

  const mail = createMailer(
    {
      BREVO_SMTP_LOGIN: "login@smtp-brevo.com",
      BREVO_SMTP_KEY: "super-secret-key",
      MAIL_FROM: "Bikes <sender@example.com>",
    },
    {
      createTransport() {
        return {
          async sendMail() {
            const error = new Error(
              "Invalid login: 535 5.7.8 user login@smtp-brevo.com failed",
            );
            error.code = "EAUTH";
            error.responseCode = 535;
            throw error;
          },
        };
      },
    },
  );

  await assert.rejects(
    () => mail.send({ to: "rider@example.com", subject: "Verify", text: "Hello" }),
    /Email delivery failed/,
  );

  assert.equal(logged.length, 1);
  const detail = logged[0][1];
  assert.deepEqual(detail, { code: "EAUTH", responseCode: 535 });
  const serialised = JSON.stringify(logged);
  assert.equal(serialised.includes("super-secret-key"), false);
  assert.equal(serialised.includes("login@smtp-brevo.com"), false);
});
