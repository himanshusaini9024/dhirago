import { NextResponse } from "next/server";
import { resizeRemoteImage } from "../../../lib/resizeRemoteImage";

export const runtime = "nodejs";

export async function GET(request) {
  try {
    const { searchParams } = request.nextUrl;
    const url = searchParams.get("url");
    const width = searchParams.get("w");
    const quality = searchParams.get("q");

    const output = await resizeRemoteImage(url, width, quality);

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
    const status = err?.status;
    if (status === 400 || status === 403) {
      return new NextResponse(err.message || "Bad request", { status });
    }
    if (status === 404) {
      return new NextResponse("Not found", { status: 404 });
    }
    console.error("Image proxy error:", err?.message || err);
    return new NextResponse("Image processing failed", { status: 500 });
  }
}
