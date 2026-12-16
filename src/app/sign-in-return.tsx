"use client";

import type { AuthChangeEvent } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { hasProviderError, restoredEmail, type AuthNotice } from "@/lib/auth-flow";
import { createClient } from "@/lib/supabase/client";

const channelName = "first-move:auth";

const messages: Record<AuthNotice, string> = {
  success: "You’re signed in. Manage sync in Settings.",
  invalid: "This sign-in link is invalid, expired or already used. Some email filters open links first. Request a new email in Settings and use only the latest one.",
  browser: "We couldn’t find this sign-in request. Request a new email and open the latest link in the same browser and profile on this device.",
  session: "We couldn’t restore your sign-in. Allow cookies for this site and try again in the browser where you requested the email.",
  unavailable: "We couldn’t reach the sign-in service. Check your connection and try again.",
};

function openChannel() {
  try {
    return new BroadcastChannel(channelName);
  } catch {
    // Private contexts can block channels. Focus and visibility still work.
    return null;
  }
}

// A server-side code exchange writes cookies without firing a browser
// SIGNED_IN event. Only a waiting tab for this account should resume.
export function usePendingSignIn(initialEmail: string | null) {
  const router = useRouter();
  const [requestedEmail, setRequestedEmail] = useState("");

  useEffect(() => {
    if (initialEmail) {
      const { data } = createClient().auth.onAuthStateChange((event: AuthChangeEvent) => {
        if (event === "SIGNED_OUT") {
          setRequestedEmail("");
          router.refresh();
        }
      });
      return () => data.subscription.unsubscribe();
    }
    if (!requestedEmail) return;
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const email = await restoredEmail(createClient().auth);
        if (active && email?.toLowerCase() === requestedEmail.toLowerCase()) router.refresh();
      } catch {
        // Preserve the guest workspace and retry on the next focus.
      } finally {
        checking = false;
      }
    };
    const channel = openChannel();
    if (channel) channel.onmessage = (event) => {
      if (event.data === "check") void check();
    };
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      channel?.close();
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [initialEmail, requestedEmail, router]);

  return { requestedEmail, setRequestedEmail };
}

export function SignInReturn({ notice, openSettings }: {
  notice: AuthNotice | null;
  openSettings: () => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    const fragmentError = hasProviderError(new URLSearchParams(url.hash.slice(1)));
    if (!notice && fragmentError) {
      window.location.replace("/app?auth=error");
      return;
    }
    if (!notice) return;
    url.searchParams.delete("auth");
    url.hash = "";
    window.history.replaceState(null, "", url);
    if (notice === "success") {
      const channel = openChannel();
      channel?.postMessage("check");
      channel?.close();
    }
  }, [notice]);

  if (!notice || dismissed) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 rounded-2xl border border-stone-200 bg-white px-4 py-2 text-sm leading-6">
      <p role={notice === "success" ? "status" : "alert"} className="min-w-48 flex-1">{messages[notice]}</p>
      <button type="button" className="min-h-11 font-bold underline" onClick={() => {
        setDismissed(true);
        openSettings();
      }}>Settings</button>
      <button type="button" className="min-h-11" onClick={() => setDismissed(true)}>Dismiss</button>
    </div>
  );
}
