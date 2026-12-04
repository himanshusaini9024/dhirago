import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("shipping");
}

export default function ShippingLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="shipping" />
      {children}
    </>
  );
}
