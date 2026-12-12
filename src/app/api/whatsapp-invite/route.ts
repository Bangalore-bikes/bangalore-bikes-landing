import { handleWhatsAppInvitePost } from "@/lib/whatsapp-invite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleWhatsAppInvitePost(request);
}
