"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { deactivateShopAnalytics, syncShopAnalytics } from "@/lib/shop-analytics";

export function ShopAnalytics() {
  const path = usePathname();
  useLayoutEffect(() => {
    syncShopAnalytics();
    window.addEventListener("qsd-consent", syncShopAnalytics);
    return () => {
      window.removeEventListener("qsd-consent", syncShopAnalytics);
      deactivateShopAnalytics();
    };
  }, [path]);
  return null;
}