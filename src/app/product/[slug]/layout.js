import CrawlSeo from "../../../components/seo/CrawlSeo";
import { SITE_LINKS } from "../../../lib/pageSeo";

export default function ProductLayout({ children }) {
  return (
    <>
      {/* Product H1 / Product schema come from the page; keep crawl links category-neutral */}
      {children}
      <CrawlSeo
        h2="Explore more from Dhirago"
        description="Continue shopping Dhirago menswear collections, learn about our craft, or get help with your order."
        links={SITE_LINKS}
      />
    </>
  );
}
