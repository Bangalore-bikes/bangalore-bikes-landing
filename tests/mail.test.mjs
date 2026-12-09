import assert from "node:assert/strict";
import test from "node:test";
import { createMailer } from "../src/lib/mail.ts";

test("Brevo SMTP uses authenticated STARTTLS and sends the configured sender", async () => {
  let config;
  let delivered;
  const mail = createMailer(
    {
      BREVO_SMTP_LOGIN: "login@smtp-brevo.com",
      BREVO_SMTP_KEY: "xsmtpsib-test-only-key",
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

test("Brevo HTTP API sends via BREVO_API_KEY or xkeysib key without SMTP", async () => {
  const calls = [];
  const mail = createMailer(
    {
      BREVO_SMTP_KEY: "xkeysib-test-api-key",
      MAIL_FROM: "Bangalore Bikes <sender@example.com>",
    },
    undefined,
    async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ messageId: "ok" }), { status: 201 });
    },
  );
  assert.equal(mail.configured, true);
  await mail.send({
    to: "rider@example.com",
    subject: "Reset",
    text: "Reset link.",
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.brevo.com/v3/smtp/email");
  const payload = JSON.parse(calls[0].init.body);
  assert.deepEqual(payload.sender, {
    email: "sender@example.com",
    name: "Bangalore Bikes",
  });
  assert.equal(calls[0].init.headers["api-key"], "xkeysib-test-api-key");
});

test("SMTP failures include safe status codes without echoing secrets", async () => {
  const mail = createMailer(
    {
      BREVO_SMTP_LOGIN: "login@smtp-brevo.com",
      BREVO_SMTP_KEY: "xsmtpsib-bad-key",
      MAIL_FROM: "sender@example.com",
    },
    {
      createTransport() {
        return {
          async sendMail() {
            const err = new Error("535 5.7.8 Authentication failed");
            Object.assign(err, { code: "EAUTH", responseCode: 535, command: "AUTH PLAIN" });
            throw err;
          },
        };
      },
    },
  );
  await assert.rejects(
    mail.send({ to: "secret@example.com", subject: "Hi", text: "Body" }),
    (error) =>
      error.message.includes("code=EAUTH") &&
      error.message.includes("smtp=535") &&
      !error.message.includes("secret@example.com"),
  );
});

test("custom SMTP configuration works with explicit host and port", async () => {
  let config;
  const mail = createMailer(
    {
      SMTP_HOST: "smtp.gmail.com",
      SMTP_PORT: "465",
      SMTP_USER: "club@gmail.com",
      SMTP_PASS: "app-password",
      MAIL_FROM: "Bangalore Bikes <club@gmail.com>",
    },
    {
      createTransport(options) {
        config = options;
        return { async sendMail() {} };
      },
    },
  );
  assert.equal(mail.configured, true);
  await mail.send({ to: "rider@example.com", subject: "Test", text: "Hello" });
  assert.equal(config.host, "smtp.gmail.com");
  assert.equal(config.port, 465);
  assert.equal(config.secure, true);
});

test("a partial SMTP configuration does not pretend mail is available", () => {
  assert.equal(
    createMailer({ BREVO_SMTP_KEY: "test", MAIL_FROM: "sender@example.com" })
      .configured,
    false,
  );
});
