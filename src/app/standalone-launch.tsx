"use client";

import { useEffect } from "react";
import { hasProviderError } from "@/lib/auth-flow";

// Previously installed copies can still open the old start_url.
export function StandaloneLaunch() {
  useEffect(() => {
    if (hasProviderError(new URLSearchParams(window.location.hash.slice(1)))) {
      window.location.replace("/app?auth=error");
      return;
    }
    const ios = "standalone" in navigator && navigator.standalone === true;
    if (ios || window.matchMedia("(display-mode: standalone)").matches) {
      window.location.replace("/app");
    }
  }, []);
  return null;
}
