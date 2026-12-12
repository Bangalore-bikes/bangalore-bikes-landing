import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { httpsRedirectUrl } from "@/lib/security/headers";

export function middleware(request: NextRequest) {
  const redirectTarget = httpsRedirectUrl(request);
  if (redirectTarget) {
    return NextResponse.redirect(redirectTarget, 308);
  }
  return NextResponse.next();
}
