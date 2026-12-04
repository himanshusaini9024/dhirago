import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("privacy");
}

export default function PrivacyLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="privacy" />
      {children}
    </>
  );
}
