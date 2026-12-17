import { createClient } from "@supabase/supabase-js";

import { getMobilePublicConfig } from "../config.ts";

// OTP sends and deletion verification must not replace the native PKCE
// verifier, notify the app's auth listener or persist a second account.
export function createEmailCodeAuth(config = getMobilePublicConfig()) {
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: {
      storageKey: "first-move-email-code",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  }).auth;
}
