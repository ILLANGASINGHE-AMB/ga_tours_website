"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { resolveCutout, resolveSiteImage, type SiteImageOverrides } from "@/lib/siteImages";

const SiteImagesContext = createContext<SiteImageOverrides>(undefined);

/** Hands the admin's picture choices to every client component without threading props through each page. */
export function SiteImagesProvider({ images, children }: { images: SiteImageOverrides; children: ReactNode }) {
  return <SiteImagesContext.Provider value={images}>{children}</SiteImagesContext.Provider>;
}

/** `const img = useSiteImage(); img("headerLogo")` */
export function useSiteImage() {
  const overrides = useContext(SiteImagesContext);
  return useCallback((key: string) => resolveSiteImage(overrides, key), [overrides]);
}

/** `const cutout = useCutout(); cutout(vehicle.slug, vehicle.image)` */
export function useCutout() {
  const overrides = useContext(SiteImagesContext);
  return useCallback((slug: string, fallback: string) => resolveCutout(overrides, slug, fallback), [overrides]);
}
