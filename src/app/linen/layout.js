import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("linen");
}

export default function LinenLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="linen" />
      {children}
    </>
  );
}
