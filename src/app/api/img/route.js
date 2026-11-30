import sharp from "sharp";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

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

export async function GET(request) {
  try {
    const { searchParams } = request.nextUrl;
    const resolved = resolveUrl(searchParams.get("url"));
    if (!resolved) {
      return new NextResponse("Missing url", { status: 400 });
    }

    let parsed;
    try {
      parsed = new URL(resolved);
    } catch {
      return new NextResponse("Invalid url", { status: 400 });
    }

    if (!ALLOWED_HOSTS.has(parsed.hostname)) {
      return new NextResponse("Host not allowed", { status: 403 });
    }

    const width = clamp(searchParams.get("w"), 16, 1920, 800);
    const quality = clamp(searchParams.get("q"), 30, 90, 75);

    const upstream = await fetch(resolved, {
      // Reuse the same original across many resize sizes.
      next: { revalidate: 60 * 60 * 24 * 30 },
      headers: { Accept: "image/*,*/*" },
    });

    if (!upstream.ok) {
      return new NextResponse(`Upstream ${upstream.status}`, {
        status: upstream.status === 404 ? 404 : 502,
      });
    }

    const input = Buffer.from(await upstream.arrayBuffer());
    const output = await sharp(input, { failOn: "none" })
      .rotate()
      .resize({
        width,
        withoutEnlargement: true,
        fit: "inside",
      })
      .webp({ quality, effort: 4 })
      .toBuffer();

    return new NextResponse(output, {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control":
          "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable",
        "CDN-Cache-Control": "public, max-age=31536000",
        "Vercel-CDN-Cache-Control": "public, max-age=31536000",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("Image proxy error:", err?.message || err);
    return new NextResponse("Image processing failed", { status: 500 });
  }
}
