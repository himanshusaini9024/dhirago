import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Legacy image proxy.
 *
 * Sharp resizing here caused the Vercel Fluid CPU spike that paused
 * deployments. Prefer CDN URLs via `buildImgProxyUrl` / next/image loader.
 *
 * For old cached clients still hitting this route: redirect to the original
 * CDN URL (no CPU-heavy resize).
 */
export async function GET(request) {
  const { searchParams } = request.nextUrl;
  const url = searchParams.get("url");

  if (!url) {
    return new NextResponse("Missing url", { status: 400 });
  }

  try {
    // Allow relative ecommerce paths
    const target =
      url.startsWith("http://") || url.startsWith("https://")
        ? url
        : url.startsWith("//")
          ? `https:${url}`
          : url.startsWith("/")
            ? `${(process.env.NEXT_PUBLIC_IMG_URL || "https://images.dhirago.com").replace(/\/$/, "")}${url}`
            : null;

    if (!target) {
      return new NextResponse("Invalid url", { status: 400 });
    }

    const parsed = new URL(target);
    const allowed = new Set([
      "images.dhirago.com",
      "res.cloudinary.com",
      "pub-f4b2c7f0b6174bbdb5e18f57a2251298.r2.dev",
      "pub-f4b2c7f0b6f74bbdb5e18f57a2251298.r2.dev",
      "dhirago-images-761186487122-eu-north-1-an.s3.eu-north-1.amazonaws.com",
    ]);

    if (!allowed.has(parsed.hostname)) {
      return new NextResponse("Host not allowed", { status: 403 });
    }

    // Cheap path: redirect to CDN instead of Sharp-processing on Vercel.
    return NextResponse.redirect(parsed.toString(), 302);
  } catch {
    return new NextResponse("Invalid url", { status: 400 });
  }
}
