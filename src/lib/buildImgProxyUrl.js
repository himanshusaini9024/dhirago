/**
 * Image URL helper.
 *
 * Previously routed every remote image through `/api/img` (Sharp on a
 * Node serverless function). That burned Fluid Active CPU and paused the
 * Vercel deployment. We now serve CDN URLs directly.
 *
 * `/api/img` remains available for legacy/cached links only.
 */
export function buildImgProxyUrl(src, _width = 800, _quality = 75) {
  if (!src) return src;

  // Already proxied / local / data URLs — leave alone
  if (src.startsWith("/api/img")) return src;
  if (src.startsWith("/images/") || src.startsWith("/icons/")) return src;
  if (src.startsWith("data:") || src.startsWith("blob:")) return src;
  if (
    src.startsWith("/") &&
    !src.startsWith("//") &&
    !src.includes("/ecommerce/")
  ) {
    return src;
  }

  if (src.startsWith("//")) return `https:${src}`;
  return src;
}
