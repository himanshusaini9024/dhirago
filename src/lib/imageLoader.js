"use client";

import { buildImgProxyUrl } from "./buildImgProxyUrl";

/**
 * Bypass Vercel Image Optimization (402 when quota exceeded) while still
 * requesting width-appropriate files via our /api/img sharp proxy.
 */
export default function dhiragoImageLoader({ src, width, quality }) {
  return buildImgProxyUrl(src, width, quality);
}
