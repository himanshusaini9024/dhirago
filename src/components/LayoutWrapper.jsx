"use client";

import { usePathname } from "next/navigation";

export default function LayoutWrapper({ children }) {
  const pathname = usePathname();

  // Keep in sync with header sticky offsets (announce 36px + header/nav).
  // Home hero is full-bleed under the overlay header.
  return (
    <main
      className={
        pathname === "/"
          ? ""
          : "pt-[calc(36px+56px)] lg:pt-[calc(36px+64px+36px)]"
      }
      data-path={pathname}
      style={
        pathname === "/"
          ? undefined
          : {
              ["--announce-h"]: "36px",
              ["--header-h"]: "56px",
              ["--header-h-lg"]: "64px",
              ["--nav-h-lg"]: "36px",
            }
      }
    >
      {children}
    </main>
  );
}
