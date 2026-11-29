/**
 * Build PDP breadcrumbs from product/API category data.
 * Home → Category (dynamic) → Product
 */
export function buildProductBreadcrumbs(product = {}, siteUrl = "") {
  const name = product?.name || "Product";
  const productSlug = product?.slug || "";

  const primary =
    Array.isArray(product?.categories) && product.categories.length
      ? product.categories[0]
      : null;

  const categorySlug = String(
    primary?.slug || product?.category || product?.category_slug || "shirts",
  )
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");

  const categoryLabel = String(
    primary?.title ||
      primary?.name ||
      product?.category_title ||
      product?.category ||
      categorySlug,
  )
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

  const base = String(siteUrl || "").replace(/\/$/, "");

  return [
    {
      label: "Home",
      href: "/",
      absolute: base || "/",
    },
    {
      label: categoryLabel || "Shop",
      href: `/collections/${categorySlug || "shirts"}`,
      absolute: base
        ? `${base}/collections/${categorySlug || "shirts"}`
        : `/collections/${categorySlug || "shirts"}`,
    },
    {
      label: name,
      href: productSlug ? `/product/${productSlug}` : undefined,
      absolute: base && productSlug ? `${base}/product/${productSlug}` : undefined,
      current: true,
    },
  ];
}

export function breadcrumbsToJsonLd(crumbs = []) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.absolute ? { item: crumb.absolute } : {}),
    })),
  };
}
