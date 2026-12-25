"use client";
import { useEffect, useRef } from "react";
import { trackPublicItem } from "@/lib/shop-analytics";

export function AnalyticsViewItem({ productId }: { productId: string }) {
  const tracked = useRef<string | null>(null);
  useEffect(() => {
    const track = () => {
      if (tracked.current !== productId && trackPublicItem("view_item", productId)) tracked.current = productId;
    };
    track();
    window.addEventListener("qsd-consent", track);
    return () => window.removeEventListener("qsd-consent", track);
  }, [productId]);
  return null;
}