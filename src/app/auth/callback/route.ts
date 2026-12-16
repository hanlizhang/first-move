import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { buildAuthResultUrl, exchangeCallbackCode, hasProviderError, type CallbackResult } from "@/lib/auth-flow";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export async function GET(request: NextRequest) {
  const redirect = (result: CallbackResult) =>
    NextResponse.redirect(buildAuthResultUrl(request.url, result), {
      status: 303,
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  const params = request.nextUrl.searchParams;
  const codes = params.getAll("code");
  if (hasProviderError(params) || codes.length !== 1 || !codes[0]) return redirect("invalid");

  // Commit SDK cookie changes only on a successful exchange. A stale link
  // must not clear a newer verifier or replace an existing session.
  const response = redirect("success");
  const { url, publishableKey } = getSupabasePublicConfig();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });
  const result = await exchangeCallbackCode(codes[0], supabase.auth);
  return result === "success" ? response : redirect(result);
}
