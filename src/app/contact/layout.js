import { pageMetadata, PageCrawlSeo } from "../../lib/pageSeo";

export async function generateMetadata() {
  return pageMetadata("contact");
}

export default function ContactLayout({ children }) {
  return (
    <>
      <PageCrawlSeo pageKey="contact" />
      {children}
    </>
  );
}
