import sharp from "sharp";
import { unstable_cache } from "next/cache";

const ALLOWED_HOSTS = new Set([
  "images.dhirago.com",
  "res.cloudinary.com",
  "pub-f4b2c7f0b6174bbdb5e18f57a2251298.r2.dev",
  "pub-f4b2c7f0b6f74bbdb5e18f57a2251298.r2.dev",
  "dhirago-images-761186487122-eu-north-1-an.s3.eu-north-1.amazonaws.com",
]);

const IMG_BASE = (
  process.env.NEXT_PUBLIC_IMG_URL || "https://images.dhirago.com"
).replace(/\/$/, "");

function resolveUrl(raw) {
  if (!raw) return null;
  if (raw.startsWith("//")) return `https:${raw}`;
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  if (raw.startsWith("/")) return `${IMG_BASE}${raw}`;
  return null;
}

function clamp(n, min, max, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.round(v)));
}

async function resizeOnceBase64(resolvedUrl, width, quality) {
  const upstream = await fetch(resolvedUrl, {
    next: { revalidate: 60 * 60 * 24 * 30 },
    headers: { Accept: "image/*,*/*" },
  });

  if (!upstream.ok) {
    const err = new Error(`Upstream ${upstream.status}`);
    err.status = upstream.status === 404 ? 404 : 502;
    throw err;
  }

  const input = Buffer.from(await upstream.arrayBuffer());

  // effort 1 = faster encode for first paint
  const output = await sharp(input, { failOn: "none" })
    .rotate()
    .resize({
      width,
      withoutEnlargement: true,
      fit: "inside",
    })
    .webp({ quality, effort: 1 })
    .toBuffer();

  // base64 so Next data cache can serialize reliably
  return output.toString("base64");
}

/**
 * Resize a remote CDN image and cache the result in Next's data cache so the
 * first browser hit to /api/img can reuse work done during SSR.
 */
export async function resizeRemoteImage(rawUrl, width = 800, quality = 75) {
  const resolved = resolveUrl(rawUrl);
  if (!resolved) {
    const err = new Error("Missing url");
    err.status = 400;
    throw err;
  }

  let parsed;
  try {
    parsed = new URL(resolved);
  } catch {
    const err = new Error("Invalid url");
    err.status = 400;
    throw err;
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    const err = new Error("Host not allowed");
    err.status = 403;
    throw err;
  }

  const w = clamp(width, 16, 1920, 800);
  const q = clamp(quality, 30, 90, 75);

  const base64 = await unstable_cache(
    () => resizeOnceBase64(resolved, w, q),
    ["resize-remote-image-v2", resolved, String(w), String(q)],
    { revalidate: 60 * 60 * 24 * 30 },
  )();

  return Buffer.from(base64, "base64");
}
