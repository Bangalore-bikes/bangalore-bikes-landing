import assert from "node:assert/strict";
import test from "node:test";
import { parseWhatsAppExport } from "../src/lib/whatsapp-export.ts";

test("reads Android and iOS exports, preserves multiline text, and drops sender headers", () => {
  const source = [
    "11/23/26, 6:15 AM - Messages and calls are end-to-end encrypted.",
    "11/23/26, 6:16 AM - +91 90000 00000: Meetup at Hebbal",
    "Bring water.",
    "[23/11/26, 07:10:32] Rider: Workshop opens at 9",
    "[23/11/26, 07:11:00] Rider: <Media omitted>",
    "23/11/26, 7:12 am - Rider joined using this group's invite link",
    "[23/11/26, 07:13:00] Rider: See https://example.com/route",
  ].join("\r\n");
  assert.deepEqual(parseWhatsAppExport(source), [
    "Meetup at Hebbal\nBring water.",
    "Workshop opens at 9",
    "See https://example.com/route",
  ]);
});

test("fails closed on arbitrary text, exports with no messages, and oversized files", () => {
  assert.deepEqual(parseWhatsAppExport("Name: this is not an export"), []);
  assert.deepEqual(parseWhatsAppExport("[23/11/26, 07:11:00] Rider: image omitted"), []);
  assert.throws(() => parseWhatsAppExport("x".repeat(2_000_001)), /too large/i);
});
