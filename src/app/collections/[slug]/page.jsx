import Categorybaner from "../../../components/categorybanner";
import ProductsContent from "../../../components/products-content";
import CrawlSeo from "../../../components/seo/CrawlSeo";
import { notFound } from "next/navigation";
import { generateSEO } from "../../../utils/seo";
import { getCategoryProducts } from "../../../lib/fetchCategory";
import { SITE_LINKS } from "../../../lib/pageSeo";
import { collectionPageSchema } from "../../../lib/schema";

export const revalidate = 300;

const IMG_URL = process.env.NEXT_PUBLIC_IMG_URL || "";

function absoluteImageUrl(url) {
  if (!url) return null;
  if (String(url).startsWith("http")) return url;
  return `${IMG_URL}${url}`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await getCategoryProducts(slug);
  const { seo, exists, products } = data;

  if (!exists && !products.length) {
    return generateSEO({
      title: "Collection Not Found",
      description: "This Dhirago collection does not exist.",
      noIndex: true,
    });
  }

  return generateSEO({
    title: seo.title,
    description: seo.description,
    path: `/collections/${slug}`,
    image:
      absoluteImageUrl(seo.ogImage) ||
      "https://images.dhirago.com/ecommerce/dhirago-og.webp",
  });
}

export default async function ProductsPage({ params }) {
  const { slug } = await params;

  const data = await getCategoryProducts(slug);
  const { products, catbanner, catbanner_mobile, seo, exists } = data;

  if (!exists && !products.length) {
    notFound();
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.dhirago.com";
  const collectionName = seo.name || seo.h1 || slug;
  const schemas = collectionPageSchema({
    slug,
    name: collectionName,
    description: seo.pageDescription || seo.description,
    url: `${siteUrl}/collections/${slug}`,
    products,
    image: absoluteImageUrl(seo.ogImage || catbanner),
  });

  const crawlLinks = [
    { href: `/collections/${slug}`, label: collectionName },
    ...SITE_LINKS.filter((l) => l.href !== `/collections/${slug}`),
  ];

  return (
    <>
      <Categorybaner
        catbanner={catbanner}
        catbannerMobile={catbanner_mobile}
        slug={slug}
      />

      <CrawlSeo
        h2={seo.h2}
        description={seo.pageDescription}
        links={crawlLinks}
      />

      <section>
        <ProductsContent products={products} slug={slug} />
      </section>

      {schemas.map((schema, i) => (
        <script
          key={schema["@id"] || schema["@type"] || i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
}
