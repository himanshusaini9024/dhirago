import Link from "next/link";
import { buildProductBreadcrumbs } from "../../lib/productBreadcrumbs";

export default function Breadcrumb({ product }) {
  const crumbs = buildProductBreadcrumbs(product);

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center justify-start gap-1.5 py-0 text-[11px] tracking-[0.12em] uppercase text-[#8a847a]"
    >
      {crumbs.map((crumb, i) => {
        const isLast = i === crumbs.length - 1 || crumb.current;
        return (
          <span key={`${crumb.label}-${i}`} className="flex items-center gap-1.5">
            {isLast || !crumb.href ? (
              <span
                aria-current={isLast ? "page" : undefined}
                className="max-w-[220px] truncate text-[#2b2620] normal-case tracking-normal md:max-w-[320px]"
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="transition-colors hover:text-[#2b2620]"
              >
                {crumb.label}
              </Link>
            )}
            {!isLast && <span className="text-[#cfc8bc]" aria-hidden>/</span>}
          </span>
        );
      })}
    </nav>
  );
}
