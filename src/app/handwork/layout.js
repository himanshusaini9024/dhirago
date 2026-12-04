import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("handwork");
}

export default function HandworkLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="handwork" />
      {children}
    </>
  );
}
