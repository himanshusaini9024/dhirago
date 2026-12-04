import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("essence");
}

export default function EssenceLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="essence" />
      {children}
    </>
  );
}
