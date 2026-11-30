import { notFound } from "next/navigation";
import ProductGrid from "../../../components/product-single/ProductGrid";
import ProductsFeatured from "../../../components/products-featured";
import RecentlyViewedTracker from "../../../components/recentlyviewtracker";
import ScrollToTop from "../../../components/product-single/ScrollToTop";
import { generateSEO } from "../../../utils/seo";
import { sortProductImages } from "../../../utils/sortProductImages";
import { resolveProductPrice } from "../../../lib/festiveSale";
import {
  buildProductBreadcrumbs,
  breadcrumbsToJsonLd,
} from "../../../lib/productBreadcrumbs";
import { buildImgProxyUrl } from "../../../lib/buildImgProxyUrl";
import { resizeRemoteImage } from "../../../lib/resizeRemoteImage";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.dhirago.com";
const IMG_URL = process.env.NEXT_PUBLIC_IMG_URL || "";
/** Matches typical mobile LCP width from next/image srcset */
const LCP_IMAGE_WIDTH = 828;
const LCP_IMAGE_QUALITY = 75;

function absoluteImageUrl(url) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${IMG_URL}${url}`;
}

async function getProduct(pid) {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/product/${pid}`,
      {
        next: {
          revalidate: 30,
          tags: ["products", `product-${pid}`],
        },
      },
    );
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const product = await res.json();
    return {
      ...product,
      images: sortProductImages(product.images),
    };
  } catch (err) {
    console.error("API Error:", err);
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) {
    return generateSEO({
      title: "Product Not Found",
      description: "This Dhirago product does not exist.",
      noIndex: true,
    });
  }

  const imageUrl =
    absoluteImageUrl(product.images?.[0]?.url) ||
    "https://images.dhirago.com/ecommerce/dhirago-og.webp";

  const plainDesc = String(
    product.meta_description || product.description || "",
  )
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return generateSEO({
    title:
      product.meta_title ||
      `${product.name} | Dhirago Men's Shirt`,
    description:
      plainDesc.slice(0, 160) ||
      `Buy ${product.name} online at Dhirago — premium men's shirts and luxury Indian menswear.`,
    path: `/product/${slug}`,
    image: imageUrl,
    type: "product",
    imageWidth: 2000,
    imageHeight: 3000,
  });
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) notFound();

  const imageUrls = (product.images || [])
    .map((i) => absoluteImageUrl(i.url))
    .filter(Boolean);

  const { selling, mrp } = resolveProductPrice(product);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      image: imageUrls,
      description:
        product.meta_description ||
        String(product.description || product.name)
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      sku: product.sku || String(product.id),
      brand: {
        "@type": "Brand",
        name: "Dhirago",
      },
      offers: {
        "@type": "Offer",
        url: `${SITE_URL}/product/${slug}`,
        priceCurrency: "INR",
        price: selling,
        priceValidUntil: new Date(
          Date.now() + 1000 * 60 * 60 * 24 * 60,
        )
          .toISOString()
          .slice(0, 10),
        availability:
          Number(product.quantityAvailable) > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: {
          "@type": "Organization",
          name: "Dhirago Fashion Private Limited",
        },
      },
      ...(mrp > selling
        ? {
            additionalProperty: [
              {
                "@type": "PropertyValue",
                name: "MRP",
                value: mrp,
              },
            ],
          }
        : {}),
      ...(product.punctuation?.countOpinions > 0 && {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: product.punctuation.punctuation,
          reviewCount: product.punctuation.countOpinions,
        },
      }),
    },
    breadcrumbsToJsonLd(buildProductBreadcrumbs(product, SITE_URL)),
  ];

  const firstImage = imageUrls[0] || null;
  const lcpProxyHref = firstImage
    ? buildImgProxyUrl(firstImage, LCP_IMAGE_WIDTH, LCP_IMAGE_QUALITY)
    : null;

  // Warm Next data cache during SSR so the browser's first /api/img hit is fast.
  if (firstImage) {
    try {
      await resizeRemoteImage(firstImage, LCP_IMAGE_WIDTH, LCP_IMAGE_QUALITY);
    } catch (err) {
      console.error("LCP image warm failed:", err?.message || err);
    }
  }

  return (
    <>
      <ScrollToTop />

      {lcpProxyHref && (
        <link
          rel="preload"
          as="image"
          type="image/webp"
          href={lcpProxyHref}
          fetchPriority="high"
        />
      )}

      <RecentlyViewedTracker product={product} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd),
        }}
      />

      <ProductGrid product={product} />

      <div className="mt-10 border-t border-[#e0ddd6] md:mt-[60px]">
        <ProductsFeatured />
      </div>
    </>
  );
}
