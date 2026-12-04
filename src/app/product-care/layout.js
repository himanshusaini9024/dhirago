import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("productCare");
}

export default function ProductCareLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="productCare" />
      {children}
    </>
  );
}
