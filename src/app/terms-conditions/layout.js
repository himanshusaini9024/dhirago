import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("terms");
}

export default function TermsLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="terms" />
      {children}
    </>
  );
}
