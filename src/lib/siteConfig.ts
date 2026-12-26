import { z } from "zod";
import type { SiteConfig, SiteConfigState } from "@/types/cms";

export const PREVIEW_COOKIE = "ga_preview_draft";

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  theme: {
    ink: "#141516",
    inkMuted: "#525152",
    surface: "#fdf0e7",
    surfaceCard: "#ffffff",
    surfaceAlt: "#fbe7da",
    borderSoft: "#ead4c6",
    accent: "#9d5533",
    accentDark: "#7d4024",
    accentSoft: "#f7d9c6",
    forest: "#9d5533",
    forestLight: "#b56842",
    whatsapp: "#1fa855",
  },
  splash: {
    enabled: true,
    durationMs: 5000,
    eyebrow: "WELCOME TO",
    wordmark: "SRI LANKA",
    footerPrefix: "Start Exploring with",
    logo: "/images/ga-tours-logo.webp",
    slides: [
      { src: "/images/destinations/hero/sigiriya.webp", name: "Sigiriya Rock", region: "Cultural Triangle" },
      { src: "/images/destinations/destinations/nine-arch-bridge.webp", name: "Nine Arch Bridge", region: "Ella" },
      { src: "/images/destinations/hero/galle-fort.webp", name: "Galle Fort", region: "Southern Coast" },
      { src: "/images/destinations/destinations/kandy-temple.webp", name: "Temple of the Tooth", region: "Kandy" },
    ],
  },
  branding: {
    logo: "/images/ga-tours-logo.webp",
    favicon: "/icon-192.png",
  },
};

export function createDefaultSiteConfigState(): SiteConfigState {
  return {
    published: structuredClone(DEFAULT_SITE_CONFIG),
    draft: null,
    previous: null,
    publishedAt: new Date().toISOString(),
  };
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color like #9d5533");
// Only site-relative paths or https URLs: blocks javascript:, data: and protocol tricks.
export const assetPath = z
  .string()
  .min(1)
  .max(500)
  .refine((v) => (v.startsWith("/") && !v.startsWith("//")) || v.startsWith("https://"), "Must start with / or https://")
  // Image addresses never need these; rejecting them stops a value from breaking out of HTML/CSS contexts.
  .refine((v) => !/[<>"'`\\\s]/.test(v), "Image address contains characters that are not allowed.");
const text = (max: number) => z.string().trim().max(max);

export const siteConfigSchema = z.object({
  theme: z.object({
    ink: hex, inkMuted: hex, surface: hex, surfaceCard: hex, surfaceAlt: hex, borderSoft: hex,
    accent: hex, accentDark: hex, accentSoft: hex, forest: hex, forestLight: hex, whatsapp: hex,
  }),
  splash: z.object({
    enabled: z.boolean(),
    durationMs: z.number().int().min(1500).max(15000),
    eyebrow: text(40),
    wordmark: text(30).min(1),
    footerPrefix: text(60),
    logo: assetPath,
    slides: z.array(z.object({ src: assetPath, name: text(60), region: text(60) })).min(1).max(8),
  }),
  branding: z.object({ logo: assetPath, favicon: assetPath }),
});

/** CSS variable overrides. :root:root outranks Tailwind's :root so it wins regardless of load order. */
export function themeCss(config: SiteConfig): string {
  const t = config.theme;
  const vars: Record<string, string> = {
    "--color-ink": t.ink,
    "--color-ink-muted": t.inkMuted,
    "--color-surface": t.surface,
    "--color-surface-card": t.surfaceCard,
    "--color-surface-alt": t.surfaceAlt,
    "--color-border-soft": t.borderSoft,
    "--color-accent": t.accent,
    "--color-accent-dark": t.accentDark,
    "--color-accent-soft": t.accentSoft,
    "--color-forest": t.forest,
    "--color-forest-light": t.forestLight,
    "--color-whatsapp": t.whatsapp,
  };
  return `:root:root{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";")}}`;
}
