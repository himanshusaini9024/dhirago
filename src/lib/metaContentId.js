/**
 * Must match Google / Meta catalogue retailer id from the merchant feed:
 * sku, or DF-{dbId} when sku is missing.
 */
export function metaContentId(product) {
  if (!product || typeof product !== "object") return null;

  const sku = String(product.sku || "").trim();
  if (sku) return sku;

  const id = product.id ?? product.product_id;
  if (id !== undefined && id !== null && String(id).trim() !== "") {
    return `DF-${String(id).trim()}`;
  }

  return null;
}

export function metaContentIds(products = []) {
  return (products || [])
    .map((p) => metaContentId(p))
    .filter(Boolean);
}
