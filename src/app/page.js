import CrawlSeo from "../components/seo/CrawlSeo";
import HomeNew from "../components/home-new";
import { generateSEO } from "../utils/seo";
import { SITE_LINKS } from "../lib/pageSeo";
import { getCategoryProducts } from "../lib/fetchCategory";
import { HOME_HERO_VIDEO } from "../lib/sitemap";
import {
  brandSchema,
  organizationSchema,
  websiteSchema,
} from "../lib/schema";

export const metadata = generateSEO({
  title: "Dhirago | Premium Men's Shirts Online India — Luxury Menswear",
  description:
    "Discover Dhirago, a luxury Indian menswear brand offering premium shirts, jackets, and handcrafted garments with natural fabrics and timeless design.",
  path: "/",
});

export default async function Home() {
  const [data, bygonesData] = await Promise.all([
    getCategoryProducts("shirts"),
    getCategoryProducts("bygones"),
  ]);
  const products = Array.isArray(data?.products)
    ? data.products
    : Array.isArray(data?.category)
      ? data.category
      : [];
  const bygones = Array.isArray(bygonesData?.products)
    ? bygonesData.products
    : Array.isArray(bygonesData?.category)
      ? bygonesData.category
      : [];

  const productLinks = products.slice(0, 12).map((p) => ({
    href: `/product/${p.slug}`,
    label:
      p.name ||
      p.slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  }));

  const videoObjectLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": "https://www.dhirago.com/#home-hero-video",
    name: HOME_HERO_VIDEO.title,
    description: HOME_HERO_VIDEO.description,
    thumbnailUrl: [HOME_HERO_VIDEO.thumbnailLoc],
    contentUrl: HOME_HERO_VIDEO.contentLoc,
    uploadDate: HOME_HERO_VIDEO.publicationDate,
    isFamilyFriendly: true,
    inLanguage: "en",
    publisher: {
      "@type": "Organization",
      name: "Dhirago Fashion Private Limited",
      url: "https://www.dhirago.com/",
      logo: {
        "@type": "ImageObject",
        url: "https://images.dhirago.com/ecommerce/logo/logo.jpg",
      },
    },
  };

  const siteSchemas = [
    organizationSchema(),
    brandSchema(),
    websiteSchema(),
    videoObjectLd,
  ];

  return (
    <main>
      {siteSchemas.map((schema, i) => (
        <script
          key={schema["@id"] || schema["@type"] || i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <CrawlSeo
        h1="Dhirago — Luxury Indian Menswear"
        h2="Buy handcrafted menswear online in India"
        description="Dhirago Fashion is a luxury Indian menswear brand from Udaipur. We craft premium shirts, jackets, and timeless garments with natural fabrics, hand embroidery, block printing, and thoughtful design."
        links={[...SITE_LINKS, ...productLinks]}
      />
      <HomeNew products={products} bygones={bygones} />
    </main>
  );
}
