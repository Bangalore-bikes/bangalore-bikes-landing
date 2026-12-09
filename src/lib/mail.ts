import nodemailer from "nodemailer";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type Mailer = {
  configured: boolean;
  send(message: MailMessage): Promise<void>;
};

function domainOf(address: string): string {
  const at = address.lastIndexOf("@");
  return at === -1 ? "unknown" : address.slice(at + 1);
}

/**
 * Logs only the recipient's domain. Auth mail is uninteresting to attackers but
 * a full address in a hosting log is still personal data the site did not need
 * to keep.
 */
function redact(address: string): string {
  return `***@${domainOf(address)}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseSender(from: string): { email: string; name?: string } {
  const match = /^(.*)<([^<>]+@[^<>]+)>$/.exec(from.trim());
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, "");
    return { email: match[2].trim(), ...(name ? { name } : {}) };
  }
  return { email: from.trim() };
}

function smtpErrorSummary(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const record = error as { code?: unknown; responseCode?: unknown; command?: unknown };
  const parts = [
    typeof record.code === "string" ? `code=${record.code}` : "",
    typeof record.responseCode === "number" ? `smtp=${record.responseCode}` : "",
    typeof record.command === "string" ? `cmd=${record.command}` : "",
  ].filter(Boolean);
  return parts.length > 0 ? ` (${parts.join(" ")})` : "";
}

/**
 * Plain-text templates are the source of truth; the HTML part is generated so
 * the two can never disagree. No tracking pixels, no remote assets.
 */
function toHtml(message: MailMessage): string {
  const paragraphs = message.text
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`)
    .join("\n");
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;line-height:1.6;color:#1c1b19">${paragraphs}</body></html>`;
}

type SmtpOptions = {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  auth: { user: string; pass: string };
  connectionTimeout: number;
  greetingTimeout: number;
  socketTimeout: number;
  disableFileAccess: boolean;
  disableUrlAccess: boolean;
};

type TransportFactory = {
  createTransport(options: SmtpOptions): {
    sendMail(message: {
      from: string;
      to: string;
      subject: string;
      text: string;
      html: string;
    }): Promise<unknown>;
  };
};

function createSmtpMailer(
  transport: TransportFactory,
  options: { host: string; port: number; user: string; pass: string; from: string; providerLabel: string },
): Mailer {
  const smtp = transport.createTransport({
    host: options.host,
    port: options.port,
    secure: options.port === 465,
    requireTLS: options.port !== 465,
    auth: { user: options.user, pass: options.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return {
    configured: true,
    async send(message) {
      try {
        await smtp.sendMail({
          from: options.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html ?? toHtml(message),
        });
      } catch (error) {
        // Never log credentials or recipient email; keep only safe SMTP codes.
        throw new Error(
          `Email delivery failed via ${options.providerLabel}${smtpErrorSummary(error)}. Check sender verification and credentials.`,
        );
      }
    },
  };
}

export function createMailer(
  env: NodeJS.ProcessEnv = process.env,
  transport: TransportFactory = nodemailer,
  fetchImpl: typeof fetch = fetch,
): Mailer {
  const from = env.MAIL_FROM?.trim();
  const smtpLogin = env.BREVO_SMTP_LOGIN?.trim();
  const smtpKey = env.BREVO_SMTP_KEY?.trim();
  const brevoApiKey =
    env.BREVO_API_KEY?.trim() || (smtpKey?.startsWith("xkeysib-") ? smtpKey : "");
  const resendKey = env.RESEND_API_KEY?.trim();
  const customSmtpHost = env.SMTP_HOST?.trim();
  const customSmtpUser = env.SMTP_USER?.trim();
  const customSmtpPass = env.SMTP_PASS?.trim();
  const customSmtpPort = Number.parseInt(env.SMTP_PORT?.trim() || "587", 10) || 587;

  if (brevoApiKey && from) {
    const sender = parseSender(from);
    return {
      configured: true,
      async send(message) {
        const response = await fetchImpl("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": brevoApiKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            sender,
            to: [{ email: message.to }],
            subject: message.subject,
            textContent: message.text,
            htmlContent: message.html ?? toHtml(message),
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
          throw new Error(
            `Brevo API rejected the message with status ${response.status}`,
          );
        }
      },
    };
  }

  if (smtpLogin && smtpKey && from) {
    return createSmtpMailer(transport, {
      host: "smtp-relay.brevo.com",
      port: 587,
      user: smtpLogin,
      pass: smtpKey,
      from,
      providerLabel: "Brevo SMTP",
    });
  }

  if (customSmtpHost && customSmtpUser && customSmtpPass && from) {
    return createSmtpMailer(transport, {
      host: customSmtpHost,
      port: customSmtpPort,
      user: customSmtpUser,
      pass: customSmtpPass,
      from,
      providerLabel: "SMTP",
    });
  }

  if (resendKey && from) {
    return {
      configured: true,
      async send(message) {
        const response = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [message.to],
            subject: message.subject,
            text: message.text,
            html: message.html ?? toHtml(message),
          }),
          signal: AbortSignal.timeout(10_000),
        });

        if (!response.ok) {
          // The body may echo the recipient, so only the status is logged.
          throw new Error(
            `Resend rejected the message with status ${response.status}`,
          );
        }
      },
    };
  }

  return {
    configured: false,
    async send(message) {
      console.info(
        `[mail] not configured; would send "${message.subject}" to ${redact(message.to)}`,
      );
    },
  };
}

export const mailer = createMailer();
