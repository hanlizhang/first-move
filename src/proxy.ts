import { type NextRequest, NextResponse } from "next/server";

import { legacyAuthResultUrl } from "@/lib/auth-flow";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const destination = legacyAuthResultUrl(request.url);
  if (destination) {
    return NextResponse.redirect(destination, {
      status: 303,
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  }
  // The callback owns its response cookies. Do not refresh an old session over them.
  if (request.nextUrl.pathname === "/" || request.nextUrl.pathname === "/auth/callback") {
    return NextResponse.next();
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
