import { pageMetadata, PageCrawlSeo } from "../../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("betterMaterials");
}

export default function CmsPageLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="betterMaterials" />
      {children}
    </>
  );
}
