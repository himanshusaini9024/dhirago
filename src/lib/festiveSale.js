/**
 * Festive / Black Friday pricing — fully dynamic from product/API data.
 *
 * Sitewide master switch (.env / Vercel):
 *   NEXT_PUBLIC_FESTIVE_SALE_ENABLED=true|false
 *
 * When the switch is ON, each product decides itself:
 *   - Real markdown (special_price / currentPrice < mrp, or discount > 0)
 *     → show sale price
 *   - No markdown (prices equal / missing special / discount 0)
 *     → sell at MRP
 *
 * Optional API flags (any one forces MRP, for future admin controls):
 *   sell_at_mrp: true
 *   apply_sale / apply_festive_sale / festive_sale / sale_enabled: false
 *   category_sale_enabled / on_sale: false
 *
 * So new categories need no frontend code change:
 *   - Sale category  → set special_price + discount in admin
 *   - MRP category   → keep special_price = mrp (or discount 0) in admin
 *
 * Optional escape-hatch only (avoid if possible):
 *   NEXT_PUBLIC_FESTIVE_SALE_EXCLUDED_CATEGORIES=slug1,slug2
 */

export const FESTIVE_SALE_ENABLED =
  process.env.NEXT_PUBLIC_FESTIVE_SALE_ENABLED === "true";

const ENV_EXCLUDED_CATEGORIES = (
  process.env.NEXT_PUBLIC_FESTIVE_SALE_EXCLUDED_CATEGORIES || ""
)
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function truthyFlag(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function falsyFlag(value) {
  return value === false || value === 0 || value === "0" || value === "false";
}

function productCategoryKey(product = {}) {
  return String(
    product.category ||
      product.category_slug ||
      product.cat_slug ||
      product.collection ||
      "",
  )
    .trim()
    .toLowerCase();
}

/**
 * Explicit API/admin signal that this product must sell at MRP.
 * Works for any future category without frontend updates.
 */
export function isForcedMrp(product = {}) {
  if (!product || typeof product !== "object") return false;

  if (truthyFlag(product.sell_at_mrp) || truthyFlag(product.mrp_only)) {
    return true;
  }

  // Common "sale off" flags from product or nested category payload
  const flagKeys = [
    "apply_sale",
    "apply_festive_sale",
    "festive_sale",
    "sale_enabled",
    "category_sale_enabled",
    "on_sale",
  ];

  for (const key of flagKeys) {
    if (key in product && falsyFlag(product[key])) return true;
  }

  const cat = product.category_meta || product.category_info || product.cat;
  if (cat && typeof cat === "object") {
    if (truthyFlag(cat.sell_at_mrp) || truthyFlag(cat.mrp_only)) return true;
    for (const key of flagKeys) {
      if (key in cat && falsyFlag(cat[key])) return true;
    }
  }

  const categoryKey = productCategoryKey(product);
  if (categoryKey && ENV_EXCLUDED_CATEGORIES.includes(categoryKey)) {
    return true;
  }

  return false;
}

/**
 * True when API pricing itself represents a real sale markdown.
 * This is what makes multi-category pricing dynamic with today's API.
 */
export function hasSaleMarkdown(product = {}) {
  const mrp = toNumber(product.mrp ?? product.price ?? product.originalPrice);
  const salePrice = toNumber(
    product.currentPrice ??
      product.special_price ??
      product.price ??
      product.mrp,
  );
  const discount = toNumber(product.discount);

  if (mrp <= 0) return false;
  if (salePrice > 0 && salePrice < mrp) return true;
  if (discount > 0 && salePrice > 0 && salePrice <= mrp) return true;
  return false;
}

/** Whether festive sale pricing should apply to this product right now. */
export function isSaleActiveForProduct(product = {}) {
  if (!FESTIVE_SALE_ENABLED) return false;
  if (isForcedMrp(product)) return false;
  return hasSaleMarkdown(product);
}

/**
 * Resolve display / cart selling price from a product-like object.
 * Dynamic per product — no hardcoded category list required.
 */
export function resolveProductPrice(product = {}) {
  const mrp = toNumber(product.mrp ?? product.price ?? product.originalPrice);
  const salePrice = toNumber(
    product.currentPrice ??
      product.special_price ??
      product.price ??
      product.mrp,
  );

  if (!isSaleActiveForProduct(product)) {
    const selling = mrp || salePrice;
    return { selling, mrp: selling, discount: 0 };
  }

  const selling = salePrice || mrp;
  const listMrp = mrp || salePrice;
  const discount =
    toNumber(product.discount) ||
    (listMrp > 0 && selling < listMrp
      ? Math.round(((listMrp - selling) / listMrp) * 100)
      : 0);

  return {
    selling,
    mrp: listMrp,
    discount,
  };
}

/** @deprecated use isForcedMrp / isSaleActiveForProduct — kept for older imports */
export function isFestiveSaleExcluded(productOrCategory = {}) {
  if (typeof productOrCategory === "string") {
    return ENV_EXCLUDED_CATEGORIES.includes(
      productOrCategory.trim().toLowerCase(),
    );
  }
  return isForcedMrp(productOrCategory);
}

export const FESTIVE_SALE_EXCLUDED_CATEGORIES = ENV_EXCLUDED_CATEGORIES;
