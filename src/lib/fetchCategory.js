const API_URL = process.env.NEXT_PUBLIC_API_URL;
const FETCH_TIMEOUT_MS = 8000;

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

function plainText(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatName(slug) {
  return String(slug || "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Normalize category API payload into a stable shape for SEO + listing.
 * Backend may send fields flat and/or under `meta`.
 */
export function normalizeCategoryPayload(data = {}, slug = "") {
  const meta = data?.meta && typeof data.meta === "object" ? data.meta : {};
  const name =
    data.name ||
    data.title ||
    meta.name ||
    meta.title ||
    formatName(slug || data.slug || meta.slug);

  const description =
    plainText(
      data.description ||
        meta.description ||
        data.summary ||
        meta.summary ||
        "",
    ) ||
    `Shop ${name} from Dhirago — premium menswear rooted in traditional textiles, thoughtful craft, and timeless design.`;

  const metaTitle =
    data.meta_title ||
    meta.meta_title ||
    (slug === "shirts"
      ? "Men's Shirts | Buy Premium Shirts Online in India"
      : slug === "bygones"
        ? "Bygones | Vintage Kantha Jackets & Shackets | Dhirago"
        : `Dhirago ${name} | Buy Online in India`);

  const metaDescription =
    plainText(data.meta_description || meta.meta_description || "") ||
    description;

  return {
    products: Array.isArray(data?.category) ? data.category : [],
    catbanner: data?.catbanner ?? null,
    catbanner_mobile: data?.catbanner_mobile ?? null,
    exists: Boolean(
      data?.meta ||
        data?.meta_title ||
        data?.name ||
        data?.title ||
        data?.slug ||
        (Array.isArray(data?.category) && data.category.length > 0),
    ),
    seo: {
      name,
      slug: data.slug || meta.slug || slug,
      title: metaTitle,
      description: metaDescription.slice(0, 160),
      h1: data.h1 || meta.h1 || `Dhirago ${name} Collection`,
      h2:
        data.h2 ||
        meta.h2 ||
        `Buy premium ${String(name).toLowerCase()} online in India`,
      pageDescription: description,
      sell_at_mrp: Boolean(data.sell_at_mrp ?? meta.sell_at_mrp),
      apply_sale: data.apply_sale ?? meta.apply_sale,
      show_in_menu: data.show_in_menu ?? meta.show_in_menu,
      ogImage: data.catbanner || meta.photo || null,
    },
  };
}

export async function getCategoryProducts(slug) {
  try {
    const res = await fetchWithTimeout(`${API_URL}/api/category/${slug}`, {
      next: {
        revalidate: 300,
        tags: ["products", "categories", `category-${slug}`],
      },
    });

    if (!res.ok) {
      throw new Error(`API Error: ${res.status}`);
    }

    const contentType = res.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      throw new Error("Response is not JSON");
    }

    const data = await res.json();
    return normalizeCategoryPayload(data, slug);
  } catch (error) {
    console.error("Category fetch error:", error.message);
    return normalizeCategoryPayload(
      { category: [], catbanner: null, catbanner_mobile: null },
      slug,
    );
  }
}

/** Active menu categories from backend (dynamic header / sitemap). */
export async function getMenuCategories() {
  try {
    const res = await fetchWithTimeout(`${API_URL}/api/categories?menu=1`, {
      next: {
        revalidate: 60,
        tags: ["categories", "menu"],
      },
    });
    if (!res.ok) throw new Error(`API Error: ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.categories) ? data.categories : [];
    return list
      .filter((c) => c?.slug)
      .map((c) => ({
        id: c.id,
        label: c.name || c.title || formatName(c.slug),
        href: `/collections/${c.slug}`,
        slug: c.slug,
        sell_at_mrp: Boolean(c.sell_at_mrp),
      }));
  } catch (error) {
    console.error("Menu categories fetch error:", error.message);
    return [];
  }
}
