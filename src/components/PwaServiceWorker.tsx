"use client";

import { useEffect } from "react";

export function PwaServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const isSecureContext = window.location.protocol === "https:" || window.location.hostname === "localhost";
    if (!isSecureContext) return;

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Registration should never block the learning platform.
    });
  }, []);

  return null;
}
