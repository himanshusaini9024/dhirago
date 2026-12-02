/** Bygones category helpers — max 1 unit per product in cart. */

export function isBygonesCategory(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .includes("bygones");
}

export function isBygonesProduct(product = {}) {
  if (!product || typeof product !== "object") return false;
  if (isBygonesCategory(product.category)) return true;
  if (isBygonesCategory(product.category_slug)) return true;
  if (isBygonesCategory(product.category_title)) return true;
  if (product.sell_at_mrp && isBygonesCategory(product.category)) return true;

  const cats = product.categories;
  if (Array.isArray(cats)) {
    return cats.some((c) =>
      isBygonesCategory(c?.slug || c?.name || c?.title || c),
    );
  }
  return false;
}

export const BYGONES_MAX_QTY = 1;
export const BYGONES_LIMIT_MESSAGE =
  "Bygones pieces are limited to 1 per product.";

/**
 * Returns null if add is allowed, otherwise an error message.
 */
export function getBygonesAddBlockReason(cartItems = [], product = {}, count = 1) {
  if (!isBygonesProduct(product)) return null;

  // One-of-a-kind: same design (id) cannot exceed max qty, regardless of size/color.
  const existingQty = (cartItems || [])
    .filter((item) => String(item.id) === String(product.id))
    .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const nextQty = existingQty + (Number(count) || 1);
  if (nextQty > BYGONES_MAX_QTY) return BYGONES_LIMIT_MESSAGE;
  return null;
}

export function clampBygonesQuantity(product, quantity) {
  const qty = Number(quantity) || 0;
  if (!isBygonesProduct(product)) return qty;
  return Math.min(qty, BYGONES_MAX_QTY);
}
