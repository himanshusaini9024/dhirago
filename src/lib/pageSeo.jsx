import CrawlSeo from "../components/seo/CrawlSeo";
import { generateSEO } from "../utils/seo";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/** Shared internal links so public pages are never crawl dead-ends */
export const SITE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/collections/shirts", label: "Shirts" },
  { href: "/collections/bygones", label: "Bygones" },
  { href: "/about", label: "About" },
  { href: "/handwork", label: "Handwork" },
  { href: "/timeless", label: "Timeless" },
  { href: "/pages/better-materials", label: "Materials" },
  { href: "/contact", label: "Contact" },
  { href: "/faq", label: "FAQ" },
  { href: "/product-care", label: "Product Care" },
  { href: "/sitemap", label: "Sitemap" },
];

/** Fallback defaults when API is unavailable */
export const PAGE_SEO = {
  about: {
    title: "About Dhirago | Luxury Indian Menswear Brand from Udaipur",
    description:
      "About Dhirago Fashion — a luxury Indian menswear brand from Udaipur making premium men's shirts with traditional textiles, hand embroidery, and timeless craft.",
    path: "/about",
    crawl: {
      h1: "About Dhirago — Luxury Indian Menswear Brand",
      h2: "Our story and craft philosophy",
      description:
        "Dhirago (Dhirago Fashion Private Limited) is a luxury Indian menswear brand based in Udaipur. We craft premium men's shirts that celebrate simplicity, comfort, and well-considered details—shaped in stillness and refined through time.",
      links: SITE_LINKS,
    },
  },
  contact: {
    title: "Contact Dhirago Menswear | Customer Support India",
    description:
      "Contact Dhirago menswear for orders, product questions, and support. Email contact@dhirago.com or WhatsApp for help with premium men's shirts.",
    path: "/contact",
    crawl: {
      h2: "Get in touch with Dhirago",
      description:
        "Reach the Dhirago Fashion team for product details, orders, shipping, and care guidance for premium men's shirts in India.",
      links: SITE_LINKS,
    },
  },
  faq: {
    title: "FAQ | Dhirago Menswear",
    description:
      "Frequently asked questions about Dhirago shirts, sizing, shipping, returns, and product care.",
    path: "/faq",
    crawl: {
      h2: "Helpful answers for shopping with Dhirago",
      description:
        "Find answers on sizing, shipping, returns, fabrics, and caring for your Dhirago garments.",
      links: SITE_LINKS,
    },
  },
  privacy: {
    title: "Privacy Policy | Dhirago",
    description:
      "Read how Dhirago collects, uses, and protects your personal information when you shop with us.",
    path: "/privacy",
    crawl: {
      h2: "How we protect your data",
      description:
        "Our privacy policy explains personal data use, cookies, and your rights when using dhirago.com.",
      links: SITE_LINKS,
    },
  },
  shipping: {
    title: "Shipping & Returns | Dhirago",
    description:
      "Learn about Dhirago shipping timelines, delivery, exchanges, and return guidelines for orders in India.",
    path: "/shipping-and-return",
    crawl: {
      h2: "Delivery and return guidelines",
      description:
        "Shipping timelines, delivery expectations, and how to return or exchange Dhirago orders.",
      links: SITE_LINKS,
    },
  },
  terms: {
    title: "Terms & Conditions | Dhirago",
    description:
      "Terms and conditions for shopping on Dhirago—orders, payments, usage of the website, and policies.",
    path: "/terms-conditions",
    crawl: {
      h2: "Website and purchase terms",
      description:
        "The terms that apply when browsing and purchasing from Dhirago online.",
      links: SITE_LINKS,
    },
  },
  handwork: {
    title: "Hand Embroidery & Craft | Dhirago",
    description:
      "Explore Dhirago hand embroidery—Sashiko, Kantha, and Tangaliya-inspired detailing crafted by skilled artisans.",
    path: "/handwork",
    crawl: {
      h2: "The handwork behind every garment",
      description:
        "From khakha pinning to adda embroidery, discover how Dhirago handwork is made with patience and precision.",
      links: SITE_LINKS,
    },
  },
  timeless: {
    title: "Timeless Design | Dhirago",
    description:
      "Explore Dhirago’s timeless perspective—beauty that deepens with wear, age, and lived-in character.",
    path: "/timeless",
    crawl: {
      h1: "Timeless Design at Dhirago",
      h2: "Beauty that grows with time",
      description:
        "A reflection on character, patina, and garments made to gather meaning as they are worn and kept.",
      links: SITE_LINKS,
    },
  },
  linen: {
    title: "Linen Menswear | Dhirago",
    description:
      "Discover Dhirago linen menswear—natural fabrics, refined construction, and lasting comfort.",
    path: "/linen",
    crawl: {
      h2: "Natural linen, thoughtfully made",
      description:
        "Dhirago linen pieces prioritise comfort, breathability, and enduring craft.",
      links: SITE_LINKS,
    },
  },
  essence: {
    title: "The Essence of Dhirago",
    description:
      "The essence of Dhirago—slow living, traditional textiles, and menswear refined through craft and time.",
    path: "/essence",
    crawl: {
      h2: "What Dhirago stands for",
      description:
        "A quieter approach to luxury menswear rooted in material honesty and handmade detail.",
      links: SITE_LINKS,
    },
  },
  productCare: {
    title: "Product Care Guide | Dhirago",
    description:
      "Care guides for Dhirago cotton, linen, silk, modal, and lycra garments—wash, dry, iron, and avoid tips.",
    path: "/product-care",
    crawl: {
      h1: "Product Care Guide",
      h2: "How to care for your Dhirago garments",
      description:
        "Fabric-specific washing, drying, ironing, and care advice to help your pieces last.",
      links: SITE_LINKS,
    },
  },
  betterMaterials: {
    title: "Better Materials | Dhirago",
    description:
      "Learn about Dhirago’s better materials—linen, kala cotton, and fabrics chosen for comfort and longevity.",
    path: "/pages/better-materials",
    crawl: {
      h2: "Materials that shape every garment",
      description:
        "True craftsmanship starts with the material—chosen with care for wearer and world.",
      links: SITE_LINKS,
    },
  },
  home: {
    title: "Dhirago | Luxury Indian Menswear",
    description:
      "Discover Dhirago, a luxury Indian menswear brand offering premium shirts, jackets, and handcrafted garments with natural fabrics and timeless design.",
    path: "/",
    crawl: {
      description:
        "Dhirago Fashion is a luxury Indian menswear brand from Udaipur. We craft premium shirts, jackets, and timeless garments with natural fabrics, hand embroidery, block printing, and thoughtful design.",
      links: SITE_LINKS,
    },
  },
};

function fallbackPage(key) {
  return PAGE_SEO[key] || null;
}

function mergePage(key, apiData) {
  const fallback = fallbackPage(key);
  if (!apiData && !fallback) return null;

  return {
    title: apiData?.meta_title || fallback?.title || "Dhirago",
    description:
      apiData?.meta_description || fallback?.description || "Dhirago menswear",
    path: apiData?.path || fallback?.path || "/",
    crawl: {
      ...(fallback?.crawl || {}),
      ...(apiData?.h1 ? { h1: apiData.h1 } : {}),
      ...(apiData?.h2 ? { h2: apiData.h2 } : {}),
      ...(apiData?.crawl_description
        ? { description: apiData.crawl_description }
        : {}),
      links: SITE_LINKS,
    },
  };
}

export async function fetchPageSeo(key) {
  const fallback = fallbackPage(key);
  if (!API_URL) return fallback;

  try {
    const res = await fetch(`${API_URL}/api/page-seo/${encodeURIComponent(key)}`, {
      next: { tags: ["page-seo", `page-seo-${key}`], revalidate: 300 },
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    return mergePage(key, data);
  } catch {
    return fallback;
  }
}

export async function pageMetadata(key) {
  const page = await fetchPageSeo(key);
  if (!page) return generateSEO({ title: "Dhirago", path: "/" });
  return generateSEO({
    title: page.title,
    description: page.description,
    path: page.path,
  });
}

export async function PageCrawlSeo({ pageKey }) {
  const page = await fetchPageSeo(pageKey);
  if (!page?.crawl) return null;
  return <CrawlSeo {...page.crawl} />;
}
