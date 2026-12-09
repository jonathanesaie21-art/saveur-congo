"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FOOTER_EXPLORE,
  FOOTER_PARTICIPATE,
  PUBLIC_NAV,
  isActive,
} from "./public-nav";
import { SiteFooter, SiteHeader } from "./SiteLayout";

export function PublicHeader() {
  const pathname = usePathname();
  const items = PUBLIC_NAV.map((item) => ({
    ...item,
    active: isActive(pathname, item.href),
  }));
  return (
    <SiteHeader items={items} ctaHref="/contribuer" linkComponent={Link} />
  );
}

export function PublicFooter() {
  return (
    <SiteFooter
      explore={FOOTER_EXPLORE}
      participate={FOOTER_PARTICIPATE}
      linkComponent={Link}
    />
  );
}
