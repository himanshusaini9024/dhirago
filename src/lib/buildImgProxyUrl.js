/** Shared URL builder for the sharp image proxy (server + client). */
export function buildImgProxyUrl(src, width = 800, quality = 75) {
  if (!src) return src;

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

  const params = new URLSearchParams({
    url: src,
    w: String(width || 800),
    q: String(quality || 75),
  });

  return `/api/img?${params.toString()}`;
}
