"use client";

import { buildImgProxyUrl } from "./buildImgProxyUrl";

/**
 * next/image custom loader — return CDN URLs directly.
 *
 * Do NOT route through `/api/img` (Sharp). That path caused the Vercel
 * Fluid CPU spike / deployment pause.
 */
export default function dhiragoImageLoader({ src, width, quality }) {
  return buildImgProxyUrl(src, width, quality);
}
