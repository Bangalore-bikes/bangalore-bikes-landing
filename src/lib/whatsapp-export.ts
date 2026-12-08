export const WHATSAPP_EXPORT_LIMIT = 2_000_000;

// Read timestamp boundaries without interpreting locale-specific dates.
const header =
  /^\[?\d{1,4}[./-]\d{1,2}[./-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?(?:\]\s*|\s+-\s+)(.*)$/i;
const media =
  /^(?:<?(?:media|image|video|audio|sticker|document|gif) omitted>?|.+\s+\(file attached\))$/i;

export function parseWhatsAppExport(input: string): string[] {
  if (input.length > WHATSAPP_EXPORT_LIMIT)
    throw new Error("This export is too large. Use a text export under 2 MB.");
  const messages: string[] = [];
  let current: string[] | undefined;

  function finishMessage() {
    const body = current?.join("\n").trim();
    if (body && !media.test(body)) messages.push(body);
    current = undefined;
  }

  for (const rawLine of input.split(/\r\n?|\n/)) {
    const line = rawLine
      .replace(/^[\uFEFF\u200E\u200F]+/, "")
      .replace(/[\u202F\u00A0]/g, " ");
    const match = header.exec(line);
    if (match) {
      finishMessage();
      const senderEnd = match[1].indexOf(": ");
      if (senderEnd > 0) current = [match[1].slice(senderEnd + 2)];
    } else if (current) {
      current.push(line);
    }
  }
  finishMessage();
  return messages;
}
