import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("faq");
}

export default function FaqLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="faq" />
      {children}
    </>
  );
}
