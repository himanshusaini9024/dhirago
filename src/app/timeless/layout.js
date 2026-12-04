import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("timeless");
}

export default function TimelessLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="timeless" />
      {children}
    </>
  );
}
