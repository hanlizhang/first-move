"use client";

import { useEffect } from "react";

// Previously installed copies can still open the old start_url.
export function StandaloneLaunch() {
  useEffect(() => {
    const ios = "standalone" in navigator && navigator.standalone === true;
    if (ios || window.matchMedia("(display-mode: standalone)").matches) {
      window.location.replace("/app");
    }
  }, []);
  return null;
}
