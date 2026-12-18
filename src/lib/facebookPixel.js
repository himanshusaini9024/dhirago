export const newEventId = (prefix = "evt") =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}`;

import { shouldLoadMetaPixel } from "./metaEnv";

export const fbEvent = (event, data = {}, eventID = null) => {
  // MetaPixel is not mounted on local/LAN; still guard in case fbq exists from elsewhere.
  if (typeof window === "undefined" || !shouldLoadMetaPixel()) return;
  if (typeof window.fbq !== "function") return;

  if (eventID) {
    window.fbq("track", event, data, {
      eventID,
    });
  } else {
    window.fbq("track", event, data);
  }
};

/** Read a cookie exactly as stored. Do not decode — fbclid is case-sensitive and may contain %. */
const readRawCookie = (name) => {
  if (typeof document === "undefined") return undefined;
  const parts = document.cookie ? document.cookie.split("; ") : [];
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx) === name) return part.slice(idx + 1);
  }
  return undefined;
};

/**
 * Keep _fbc identical to the ad click. Meta rejects fbc when fbclid is lowercased,
 * decoded, or truncated. Only rewrite the cookie when this URL has a different fbclid.
 */
export function ensureMetaClickId() {
  if (typeof window === "undefined") return undefined;
  let fbclid = "";
  try {
    fbclid = new URLSearchParams(window.location.search).get("fbclid") || "";
  } catch {
    fbclid = "";
  }
  const current = readRawCookie("_fbc");
  if (!fbclid) return current;

  const currentClickId = current ? current.split(".").slice(3).join(".") : "";
  if (currentClickId === fbclid) return current;

  const fbc = `fb.1.${Date.now()}.${fbclid}`;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `_fbc=${fbc}; Path=/; Max-Age=7776000; SameSite=Lax${secure}`;
  return fbc;
}

/**
 * Pixel browser ids, sent with the order so the backend's server-side Purchase can be
 * matched to the same person (the API is on another domain and can't read these cookies).
 */
export const getMetaBrowserIds = () => ({
  fbp: readRawCookie("_fbp"),
  fbc: ensureMetaClickId(),
  event_source_url:
    typeof window !== "undefined" ? window.location.href : undefined,
});
