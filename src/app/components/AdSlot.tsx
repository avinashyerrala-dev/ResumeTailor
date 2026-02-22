"use client";

import { useEffect } from "react";
import Script from "next/script";

export function AdSlot({ className }: { className?: string }) {
  const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const slotId = process.env.NEXT_PUBLIC_ADSENSE_SLOT;

  useEffect(() => {
    if (!adsEnabled) {
      return;
    }
    try {
      // @ts-expect-error adsbygoogle is injected by AdSense
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense errors in local dev
    }
  }, [adsEnabled]);

  if (!adsEnabled) {
    return (
      <div className={className}>
        <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Ad space</div>
      </div>
    );
  }

  return (
    <div className={className}>
      <Script
        async
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`}
        crossOrigin="anonymous"
        strategy="afterInteractive"
      />
      <ins
        className="adsbygoogle block w-full"
        style={{ display: "block" }}
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
