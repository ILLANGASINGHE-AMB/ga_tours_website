import type { Metadata } from "next";
import "./globals.css";
import { cookies } from "next/headers";
import { readDbCached } from "@/lib/store";
import { getAdminSession } from "@/lib/auth";
import { themeCss, PREVIEW_COOKIE } from "@/lib/siteConfig";
import type { SiteConfig } from "@/types/cms";
import { LoadingSplash } from "@/components/LoadingSplash";
import { ScrollRevealObserver } from "@/components/ScrollRevealObserver";

/** Published config for visitors; the draft only for a signed-in admin who turned preview on. */
async function resolveSiteConfig(): Promise<{ config: SiteConfig; previewing: boolean }> {
  const { siteConfig } = await readDbCached();
  if (siteConfig.draft) {
    const wants = (await cookies()).get(PREVIEW_COOKIE)?.value === "1";
    if (wants && (await getAdminSession())) return { config: siteConfig.draft, previewing: true };
  }
  return { config: siteConfig.published, previewing: false };
}

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const { config } = await resolveSiteConfig();
  const homeSeo = db.seo.find((s) => s.path === "/");
  return {
    title: homeSeo?.title || `${db.settings.companyName} | ${db.settings.tagline}`,
    description:
      homeSeo?.description ||
      "Vehicle rentals, tourism transport, and luxury wedding & event hires across Sri Lanka.",
    verification: db.settings.searchConsoleVerification
      ? { google: db.settings.searchConsoleVerification }
      : undefined,
    openGraph: {
      title: homeSeo?.title || db.settings.companyName,
      description: homeSeo?.description || db.settings.tagline,
      images: homeSeo?.ogImage ? [homeSeo.ogImage] : ["/images/hero-sri-lanka.jpg"],
      type: "website",
    },
    icons: {
      icon: config.branding.favicon,
      apple: config.branding.favicon,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const db = await readDbCached();
  const { config, previewing } = await resolveSiteConfig();
  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss(config) }} />
      </head>
      <body className="min-h-screen flex flex-col bg-surface font-sans text-ink antialiased">
        {previewing && (
          <div style={{ position: "fixed", bottom: 12, left: 12, zIndex: 99999, background: "#141516", color: "#fff", padding: "6px 12px", borderRadius: 999, font: "600 12px sans-serif" }}>
            Previewing unpublished draft
          </div>
        )}
        <LoadingSplash companyName={db.settings.companyName} splash={config.splash} />
        <ScrollRevealObserver />
        {children}
      </body>
    </html>
  );
}


