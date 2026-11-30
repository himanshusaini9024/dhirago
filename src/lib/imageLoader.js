"use client";

/**
 * Bypass Vercel Image Optimization (402 when quota exceeded) while still
 * requesting width-appropriate files via our /api/img sharp proxy.
 */
export default function dhiragoImageLoader({ src, width, quality }) {
  if (!src) return src;

  // Already proxied / local public assets — leave alone.
  if (src.startsWith("/api/img")) return src;
  if (src.startsWith("/images/") || src.startsWith("/icons/")) return src;
  if (src.startsWith("data:") || src.startsWith("blob:")) return src;

  // Relative site paths that are not CDN product media.
  if (src.startsWith("/") && !src.startsWith("//") && !src.includes("/ecommerce/")) {
    return src;
  }

  const params = new URLSearchParams({
    url: src,
    w: String(width || 800),
    q: String(quality || 75),
  });

  return `/api/img?${params.toString()}`;
}
