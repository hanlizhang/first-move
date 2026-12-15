import { type NextRequest, NextResponse } from "next/server";

import { legacyAuthResultUrl } from "@/lib/auth-flow";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/") {
    const destination = legacyAuthResultUrl(request.url);
    return destination ? NextResponse.redirect(destination) : NextResponse.next();
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
