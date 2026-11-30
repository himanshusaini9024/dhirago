const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.dhirago.com"
).replace(/\/$/, "");

const ORG_ID = `${SITE_URL}/#organization`;
const BRAND_ID = `${SITE_URL}/#brand`;
const WEBSITE_ID = `${SITE_URL}/#website`;

function formatCategoryLabel(value) {
  return String(value || "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/** Resolve category slug/label from a product payload. */
export function getProductCategory(product = {}) {
  const primary =
    Array.isArray(product?.categories) && product.categories.length
      ? product.categories[0]
      : null;

  const slug = String(
    primary?.slug || product?.category || product?.category_slug || "",
  )
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");

  const label =
    formatCategoryLabel(
      primary?.title ||
        primary?.name ||
        product?.category_title ||
        product?.category ||
        slug,
    ) || "Shop";

  return { slug, label };
}

export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: "Dhirago Fashion Private Limited",
    legalName: "Dhirago Fashion Private Limited",
    alternateName: ["Dhirago", "Dhirago Menswear", "Dhirago Fashion"],
    url: `${SITE_URL}/`,
    logo: {
      "@type": "ImageObject",
      url: "https://images.dhirago.com/ecommerce/logo/logo.jpg",
    },
    image: "https://images.dhirago.com/ecommerce/dhirago-og.webp",
    description:
      "Dhirago is a luxury Indian menswear brand based in Udaipur, crafting premium shirts, jackets, and handworked garments with natural fabrics and timeless design.",
    foundingLocation: {
      "@type": "Place",
      name: "Udaipur, Rajasthan, India",
    },
    areaServed: {
      "@type": "Country",
      name: "India",
    },
    sameAs: [
      "https://www.instagram.com/dhirago_/",
      "https://wa.me/917742711543",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+91-8905524932",
      contactType: "customer service",
      email: "contact@dhirago.com",
      areaServed: "IN",
      availableLanguage: ["English", "Hindi"],
    },
    brand: { "@id": BRAND_ID },
  };
}

export function brandSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Brand",
    "@id": BRAND_ID,
    name: "Dhirago",
    alternateName: ["Dhirago Menswear", "Dhirago Fashion"],
    url: `${SITE_URL}/`,
    logo: "https://images.dhirago.com/ecommerce/logo/logo.jpg",
    description:
      "Dhirago — luxury Indian menswear rooted in craft, natural textiles, and timeless design.",
  };
}

export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: `${SITE_URL}/`,
    name: "Dhirago",
    alternateName: "Dhirago Menswear",
    description:
      "Official website of Dhirago — shop luxury Indian menswear online in India.",
    publisher: { "@id": ORG_ID },
    inLanguage: "en-IN",
  };
}

export function breadcrumbSchema(items = []) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.item ? { item: item.item } : {}),
    })),
  };
}

/** Category / collection page schema — uses the real slug, not a shirts default. */
export function collectionPageSchema({
  slug,
  name,
  description,
  url,
  products = [],
  image,
}) {
  const label = formatCategoryLabel(name || slug) || "Collection";
  const pageUrl = url || `${SITE_URL}/collections/${slug}`;

  const itemList = (products || [])
    .filter((p) => p?.slug)
    .slice(0, 24)
    .map((p, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_URL}/product/${p.slug}`,
      name: p.name || p.slug,
    }));

  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `${pageUrl}#collection`,
      name: label,
      url: pageUrl,
      description:
        description ||
        `Shop the ${label} collection from Dhirago — luxury Indian menswear.`,
      isPartOf: { "@id": WEBSITE_ID },
      about: {
        "@type": "Thing",
        name: label,
      },
      ...(image ? { image } : {}),
      ...(itemList.length
        ? {
            mainEntity: {
              "@type": "ItemList",
              name: `${label} products`,
              numberOfItems: itemList.length,
              itemListElement: itemList,
            },
          }
        : {}),
    },
    breadcrumbSchema([
      { name: "Home", item: `${SITE_URL}/` },
      { name: label, item: pageUrl },
    ]),
  ];
}

export function productPageTitle(product) {
  const { label } = getProductCategory(product);
  if (product?.meta_title) return product.meta_title;
  return `${product?.name || "Product"} | Dhirago ${label}`;
}

export function productPageDescription(product) {
  const plain = String(
    product?.meta_description || product?.description || "",
  )
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain) return plain.slice(0, 160);

  const { label } = getProductCategory(product);
  return `Buy ${product?.name || "this piece"} online at Dhirago — premium ${label.toLowerCase()} and luxury Indian menswear.`.slice(
    0,
    160,
  );
}
