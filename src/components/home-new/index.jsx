import dynamic from "next/dynamic";
import TwoUp from "./TwoUp";
import IntroStatement from "./IntroStatement";
import ProductGrid from "./ProductGrid";
import { PAPER_BG, cdn, productImage } from "./theme";
import PageIntro from "../../components/page-intro";
import Homecontent from "../../components/page-intro/home";
import shopCollection from "../../data/shop-our-collection.json";
import Marqueequoto from "../../components/page-intro/marque";

const MeetTheMaker = dynamic(() => import("./MeetTheMaker"), {
  ssr: true,
  loading: () => <div className="min-h-[28rem] w-full bg-[#f6f1e7]" aria-hidden />,
});
const ProductsFeatured = dynamic(
  () => import("../../components/page-intro/editorialGrid"),
  {
    ssr: true,
    loading: () => (
      <div
        className="aspect-[3/4] md:aspect-[16/9] w-full bg-[#ece8e2] md:px-10 md:pt-10"
        aria-hidden
      />
    ),
  },
);
const InstagramFeed = dynamic(() => import("../InstagramFeed"), {
  loading: () => (
    <section className="w-full pt-14 md:pt-20 pb-16 md:pb-24" aria-hidden>
      <div className="max-w-[1820px] mx-auto px-3 sm:px-5 md:px-8">
        <div className="w-36 h-4 bg-[#ece8e2] animate-pulse mx-auto mb-10" />
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-[2px] sm:gap-1">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-square bg-[#ece8e2] animate-pulse" />
          ))}
        </div>
      </div>
    </section>
  ),
});

const bySlug = (list, slug) => list.find((p) => p.slug === slug);
export const FESTIVE_SALE_ENABLED =
  process.env.NEXT_PUBLIC_FESTIVE_SALE_ENABLED === "true";
const MOODS = [
  { title: "Ombre", slug: "blue-ombre-kantha-detailed-shirt" },
  { title: "Hand Embroidered", slug: "natural-grey-hand-embroidered-shirt" },
  { title: "Block Printed", slug: "light-yellow-block-printed-shirt" },
  { title: "Stripes", slug: "amber-blush-stripe-shirt" },
  { title: "Classics", slug: "ivory-beige-classic-shirt" },
  { title: "Hand Stitched", slug: "jet-black-hand-stitched-seam-shirt" },
];

const SPOTLIGHT = [
  "natural-grey-hand-embroidered-shirt",
  "blue-ombre-kantha-detailed-shirt",
  "jet-black-hand-stitched-seam-shirt",
  "hand-detailed-rust-shirt",
];

const withLiveStock = (product, liveProducts) => {
  const live = liveProducts.find(
    (item) =>
      String(item.id) === String(product.id) || item.slug === product.slug,
  );
  if (!live) return product;
  return {
    ...product,
    inStock: live.inStock,
    sizeStock: live.sizeStock,
  };
};

export default function HomeNew({ products = [], bygones = [] }) {
  const active = products.filter((p) => p.status !== "inactive");
  const newArrivals = shopCollection.products;
  const liveBygones = Array.isArray(bygones) ? bygones : [];
  const bygonesArrivals = Array.isArray(shopCollection.bygones)
    ? shopCollection.bygones
        .filter((p) => p.status !== "inactive")
        .map((p) => withLiveStock(p, liveBygones))
    : [];

  const indigo = bySlug(active, "soft-lilac-hand-detailed-button-shirt") || active[2];
  const grey = bySlug(active, "natural-grey-hand-embroidered-shirt");
  const rust = bySlug(active, "hand-detailed-rust-shirt");

  const moods = MOODS.map(({ title, slug }) => {
    const p = bySlug(active, slug);
    return p ? { title, href: `/product/${p.slug}`, src: productImage(p, 0) } : null;
  }).filter(Boolean);

  const spotlight = SPOTLIGHT.map((slug) => bySlug(active, slug))
    .filter(Boolean)
    .map((p) => ({ href: `/product/${p.slug}`, title: p.name, src: productImage(p, 1) }));

  return (
    <div style={PAPER_BG} className="text-[#2b241c]">
      {/* <CinematicHero /> */}
    {FESTIVE_SALE_ENABLED ? (
      <TwoUp
        panels={[
          {
            src: "https://images.dhirago.com/ecommerce/Home/homedesk1.jpeg",
            srcMobile:
              "https://images.dhirago.com/ecommerce/Home/homemobile1.jpeg",
            alt: "Dhirago Black Friday sale",
            href: "/collections/shirts",
            width: 1920,
            height: 1080,
            mobileWidth: 900,
            mobileHeight: 1200,
          },
          {
            src: "https://images.dhirago.com/ecommerce/Home/homedesk2.jpeg",
            srcMobile:
              "https://images.dhirago.com/ecommerce/Home/homemobile2.jpeg",
            alt: indigo?.name || "Dhirago rare moment",
            href: indigo
              ? `/product/${indigo.slug}`
              : "/collections/shirts",
            width: 1920,
            height: 1080,
            mobileWidth: 900,
            mobileHeight: 1200,
          },
        ]}
      />
    ) : (
      // <PageIntro />
       <TwoUp
        panels={[
          {
            src: "https://images.dhirago.com/ecommerce/Home/homedesk1.webp?v=212",
            srcMobile:
              "https://images.dhirago.com/ecommerce/Home/homemobile1.webp?v=3222",
            alt: "Dark Knight Indigo Kantha Jacket",
            href: "/collections/bygones",
            width: 1920,
            height: 1080,
            mobileWidth: 900,
            mobileHeight: 1200,
          },
          {
            src: "https://images.dhirago.com/ecommerce/Home/homedesk2.webp?v=21",
            srcMobile:
              "https://images.dhirago.com/ecommerce/Home/homemobile2.webp?v=3444",
            alt: "Rosewood Kantha Jacket",
            // href: indigo
            //   ? `/product/${indigo.slug}`
            //   : "/collections/shirts",
            href: "/product/rosewood-kantha-jacket",

            width: 1920,
            height: 1080,
            mobileWidth: 900,
            mobileHeight: 1200,
          },
          {
            src: "https://images.dhirago.com/ecommerce/Home/homedesk3.webp?v=212",
            srcMobile:
              "https://images.dhirago.com/ecommerce/Home/homemobile3.webp?v=2333",
            alt: "Ecru Dotwork Shirt",
            // href: indigo
            //   ? `/product/${indigo.slug}`
            //   : "/collections/shirts",
            href: "/product/ecru-dotwork-shirt",

            width: 1920,
            height: 1080,
            mobileWidth: 900,
            mobileHeight: 1200,
          },
        ]}
      />
    )}

      {/* Image banner in place of PageIntro video hero */}
      {/* <TwoUp
        panels={[
          {
            src: cdn("Home/dsc06295.webp"),
            alt: "Natural linen shirt with hand embroidery",
            href: "/collections/shirts",
            caption: "Linen",
            position: "object-[center_20%]",
          },
          {
            src: productImage(indigo, 0) || cdn("Home/wi.webp"),
            alt: indigo?.name || "Indigo shirt",
            href: indigo ? `/product/${indigo.slug}` : "/collections/shirts",
            caption: "Indigo",
            position: "object-top",
          },
        ]}
      /> */}

      {/* <TwoUp
  panels={[
    {
      // src: cdn("Home/dsc06295.webp"),
      src: "/images/cp.jpeg",
      alt: "Natural linen shirt with hand embroidery",
      href: "/collections/shirts",
      caption: "Linen",
      position: "object-[center_20%]",
    },
  ]}
/> */}
{/* <PageIntro/> */}
 {/* <TwoUp
  panels={[
   
       {
      src: "/images/cppp1.png",
      alt: "Dhirago linen shirt collection",
      href: "/collections/shirts",
      caption: "Natural Linen",
      position: "object-[center_20%]",
    }
  
  ]}
/> */}

      {/* <Ticker
        items={[
          "New shirts now live",
          "Flat 15% off on MRP",
          "Hand embroidered in India",
          "Natural linen & kala cotton",
        ]}
      /> */}

      <IntroStatement />

      <ProductGrid
        title={shopCollection.title}
        products={newArrivals}
        shirts={newArrivals}
        bygones={bygonesArrivals}
        cta={shopCollection.cta}
        bygonesCta={shopCollection.bygonesCta}
      />

      {/* <EditorialBanner
        src={cdn("Home/wi2.webp")}
        alt="Artisan embroidering a Dhirago shirt by hand"
        href="/handwork"
        position="object-[center_45%]"
      /> */}
      <Homecontent />
      {/* <Bestsellers /> */}

      {/* <Hero/> */}

      <div className="h-14 md:h-20" />


      <MeetTheMaker
        portrait={ cdn("Home/wi.webp")}
        slides={[
          { src: cdn("Home/img2.webp"), alt: "Hand embroidery on linen", position: "object-[center_40%]" },
          { src: cdn("Home/wi2.webp") , alt: "Embroidered collar detail" },
          { src: cdn("Home/aunty.jpg"), alt: "Kantha stitches being worked by hand" },
          { src: cdn("Home/meetmaker.webp") , alt: "Hand detailing on a rust shirt" },
          // { src: "/images/img9172.jpg" , alt: "Hand detailing on a rust shirt" },
 
          
        ]}
      />
      <Marqueequoto/>
        <ProductsFeatured/>


      {/* <MoodCarousel title="Shop by Mood" items={moods} /> */}

      {/* <ScriptCampaign
        src={cdn("Home/bts1.png")}
        alt="Jet black hand-stitched seam shirt"
        href="/product/jet-black-hand-stitched-seam-shirt"
        pre="the"
        title="Seam"
        sub="Hand stitched, by design"
        position="object-[22%_center] md:object-center"
      /> */}

      {/* <Spotlight items={spotlight} /> */}

      <InstagramFeed
        className="bg-transparent pb-16 md:pb-20"
        
      />

      {/* <BrandNote /> */}
    </div>
  );
}
