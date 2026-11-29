import Categorybaner from "../../../components/categorybanner";
import ProductsContent from "../../../components/products-content";
import CrawlSeo from "../../../components/seo/CrawlSeo";
import { notFound } from "next/navigation";
import { generateSEO } from "../../../utils/seo";
import { getCategoryProducts } from "../../../lib/fetchCategory";
import { SITE_LINKS } from "../../../lib/pageSeo";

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

  // Unknown empty slug → 404. Known category from API (meta/exists) can be empty.
  if (!exists && !products.length) {
    notFound();
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.dhirago.com";

  return (
    <>
      <Categorybaner
        catbanner={catbanner}
        catbannerMobile={catbanner_mobile}
        slug={slug}
      />

      <CrawlSeo
        h1={seo.h1}
        h2={seo.h2}
        description={seo.pageDescription}
        links={SITE_LINKS}
      />

      <section>
        <ProductsContent products={products} slug={slug} />
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: seo.h1 || `Dhirago ${seo.name}`,
            url: `${siteUrl}/collections/${slug}`,
            description: seo.pageDescription || seo.description,
            isPartOf: {
              "@type": "WebSite",
              name: "Dhirago",
              url: siteUrl,
            },
            about: {
              "@type": "Brand",
              name: "Dhirago",
            },
          }),
        }}
      />
    </>
  );
}
