import { getProductCategory } from "./schema";

/**
 * Build PDP breadcrumbs from product/API category data.
 * Home → Category (dynamic) → Product
 */
export function buildProductBreadcrumbs(product = {}, siteUrl = "") {
  const name = product?.name || "Product";
  const productSlug = product?.slug || "";
  const { slug: categorySlug, label: categoryLabel } =
    getProductCategory(product);

  const base = String(siteUrl || "").replace(/\/$/, "");
  const crumbs = [
    {
      label: "Home",
      href: "/",
      absolute: base || "/",
    },
  ];

  if (categorySlug) {
    crumbs.push({
      label: categoryLabel || "Shop",
      href: `/collections/${categorySlug}`,
      absolute: base
        ? `${base}/collections/${categorySlug}`
        : `/collections/${categorySlug}`,
    });
  }

  crumbs.push({
    label: name,
    href: productSlug ? `/product/${productSlug}` : undefined,
    absolute:
      base && productSlug ? `${base}/product/${productSlug}` : undefined,
    current: true,
  });

  return crumbs;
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
