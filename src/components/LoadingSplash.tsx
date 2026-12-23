"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function LoadingSplash(props: { companyName: string; tagline: string }) {
  const pathname = usePathname();
  return pathname === "/" || pathname === "/freight-scroll" ? null : <Splash {...props} />;
}

function Splash({
  companyName,
  tagline,
}: {
  companyName: string;
  tagline: string;
}) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem("ga_tours_splash_seen");
      if (seen) return;
      setVisible(true);
      sessionStorage.setItem("ga_tours_splash_seen", "1");
      const fadeTimer = setTimeout(() => setFading(true), 700);
      const hideTimer = setTimeout(() => setVisible(false), 1150);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(hideTimer);
      };
    } catch {
      return;
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink text-white transition-opacity duration-500 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      aria-hidden={fading}
    >
      <div className="flex flex-col items-center px-6 text-center">
        <div className="mb-5 rounded-3xl bg-white px-6 py-4 shadow-2xl">
          <img
            src="/images/ga-tours-logo.png"
            alt={`${companyName} logo`}
            className="h-16 w-auto object-contain sm:h-20"
          />
        </div>
        <p className="text-xs font-medium uppercase tracking-[0.26em] text-white/65">
          {tagline}
        </p>
        <div className="mt-6 h-[2px] w-48 overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-1/2 rounded-full bg-accent animate-progress-slide" />
        </div>
      </div>
    </div>
  );
}



