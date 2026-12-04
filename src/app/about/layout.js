import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("about");
}

export default function AboutLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="about" />
      {children}
    </>
  );
}
