export const newEventId = (prefix = "evt") =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}`;

import { shouldLoadMetaPixel } from "./metaEnv";

const pendingPixelEvents = [];
let pixelFlushTimer = null;

/** Meta requires a numeric value > 0 and a 3-letter currency on commerce events. */
export function normalizeMetaCustomData(data = {}) {
  const next = { ...data };
  const value = Number(next.value);
  if (Number.isFinite(value) && value > 0) {
    next.value = Math.round(value * 100) / 100;
    const currency = String(next.currency || "INR")
      .trim()
      .toUpperCase();
    next.currency = /^[A-Z]{3}$/.test(currency) ? currency : "INR";
  } else {
    delete next.value;
    delete next.currency;
  }
  return next;
}

const sendPixelEvent = (event, data, eventID) => {
  if (eventID) {
    window.fbq("track", event, data, { eventID });
  } else {
    window.fbq("track", event, data);
  }
};

const flushPendingPixelEvents = () => {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return false;
  }
  while (pendingPixelEvents.length) {
    const item = pendingPixelEvents.shift();
    sendPixelEvent(item.event, item.data, item.eventID);
  }
  return true;
};

const schedulePixelFlush = () => {
  if (pixelFlushTimer || typeof window === "undefined") return;
  let attempts = 0;
  pixelFlushTimer = window.setInterval(() => {
    attempts += 1;
    if (flushPendingPixelEvents() || attempts >= 100) {
      window.clearInterval(pixelFlushTimer);
      pixelFlushTimer = null;
    }
  }, 100);
};

export const fbEvent = (event, data = {}, eventID = null) => {
  // MetaPixel is not mounted on local/LAN; still guard in case fbq exists from elsewhere.
  if (typeof window === "undefined" || !shouldLoadMetaPixel()) return;

  const payload = normalizeMetaCustomData(data);
  const commerceEvents = new Set([
    "ViewContent",
    "AddToCart",
    "InitiateCheckout",
    "Purchase",
  ]);
  if (
    commerceEvents.has(event) &&
    !(Number(payload.value) > 0 && payload.currency)
  ) {
    return;
  }

  // Pixel script is lazy; queue until fbq exists so ViewContent is not dropped.
  if (typeof window.fbq !== "function") {
    pendingPixelEvents.push({ event, data: payload, eventID });
    schedulePixelFlush();
    return;
  }

  flushPendingPixelEvents();
  sendPixelEvent(event, payload, eventID);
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
