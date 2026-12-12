import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  generateWhatsAppQrAssets,
  getConfiguredWhatsAppInviteUrl,
} from "../src/lib/whatsapp-invite.ts";

const invite = getConfiguredWhatsAppInviteUrl();
if (!invite) {
  console.error(
    "Set WHATSAPP_INVITE_URL to a valid https://chat.whatsapp.com/... invite before generating offline QR files.",
  );
  process.exit(1);
}

const outDir = resolve(process.argv[2] || ".");
const { qrPngDataUrl, qrSvgDataUrl } = await generateWhatsAppQrAssets(invite);
const pngBytes = Buffer.from(
  qrPngDataUrl.replace(/^data:image\/png;base64,/, ""),
  "base64",
);
const svgBytes = Buffer.from(
  qrSvgDataUrl.replace(/^data:image\/svg\+xml;base64,/, ""),
  "base64",
);

await writeFile(resolve(outDir, "whatsapp-invite.png"), pngBytes);
await writeFile(resolve(outDir, "whatsapp-invite.svg"), svgBytes);
console.log("Generated offline QR assets in " + outDir);
