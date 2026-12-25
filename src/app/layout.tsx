import type { Metadata } from "next";
import { Exo_2, Gilda_Display, Public_Sans, Urbanist } from "next/font/google";
import { cache } from "react";
import "./globals.css";
import { draftMode } from "next/headers";
import { readDbCached } from "@/lib/store";
import { getAdminSession } from "@/lib/auth";
import { themeCss } from "@/lib/siteConfig";
import type { SiteConfig } from "@/types/cms";
import { LoadingSplash } from "@/components/LoadingSplash";
import { ScrollRevealObserver } from "@/components/ScrollRevealObserver";
import { SiteImagesProvider } from "@/components/SiteImagesProvider";
import { getSiteImages } from "@/lib/content";
import { resolveSiteImage } from "@/lib/siteImages";
import { SITE_NAME, SITE_URL, resolvePageSeo } from "@/lib/seo";

const exo2 = Exo_2({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  variable: "--font-exo-2",
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-public-sans",
});

const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-urbanist",
});

const gildaDisplay = Gilda_Display({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-gilda-display",
});

/** Published config for visitors; the draft only for a signed-in admin who turned preview on. */
const resolveSiteConfig = cache(async (): Promise<{ config: SiteConfig; previewing: boolean }> => {
  const { siteConfig } = await readDbCached();
  if (siteConfig.draft) {
    let enabled = false;
    try {
      enabled = (await draftMode()).isEnabled;
    } catch {
      enabled = false;
    }
    if (enabled && (await getAdminSession())) return { config: siteConfig.draft, previewing: true };
  }
  return { config: siteConfig.published, previewing: false };
});

const SEO_KEYWORDS = [
  "GA Tours and Rent a Car",
  "Rent a Car Sri Lanka",
  "Car Rental Sri Lanka",
  "Self Drive Car Rental Sri Lanka",
  "Chauffeur Driven Car Rental Sri Lanka",
  "Rent a Car Ambalangoda",
  "Rent a Car Galle",
  "Rent a Car Colombo",
  "Rent a Car Athurugiriya",
  "Car Hire Sri Lanka",
  "Airport Car Rental Sri Lanka",
  "Airport Transfer Sri Lanka",
  "Vehicle Hire Sri Lanka",
  "Affordable Car Rental Sri Lanka",
  "Daily Car Rental Sri Lanka",
  "Monthly Car Rental Sri Lanka",
  "Long Term Car Rental Sri Lanka",
  "Private Tours Sri Lanka",
  "Private Driver Sri Lanka",
  "Tourism Services Sri Lanka",
  "Wedding Car Hire Sri Lanka",
  "Bridal Car Hire Sri Lanka",
  "Event Transportation Sri Lanka",
];

/** Check whether the configured favicon is still the wide landscape logo (not suitable for Google SERPs). */
function isLegacyLandscapeFavicon(path: string | undefined): boolean {
  if (!path) return true;
  return /\/ga-tours-logo(?:-header)?\.(png|webp|jpg|jpeg)$/i.test(path.trim());
}

export async function generateMetadata(): Promise<Metadata> {
  const [db, { config }, images] = await Promise.all([
    readDbCached(),
    resolveSiteConfig(),
    getSiteImages(),
  ]);
  const homeSeo = resolvePageSeo("/", db.seo);
  const title = homeSeo.title;
  const description = homeSeo.description;
  const rawOg = homeSeo.ogImage;
  const ogImage =
    !rawOg ||
    rawOg === "/images/hero-sri-lanka.jpg" ||
    rawOg === "/images/home-hero/full-fleet.webp"
      ? resolveSiteImage(images, "shareImage")
      : rawOg;

  const customFavicon = !isLegacyLandscapeFavicon(config.branding.favicon)
    ? config.branding.favicon
    : undefined;

  return {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: {
      default: title,
      template: "%s",
    },
    description,
    keywords: SEO_KEYWORDS,
    manifest: "/manifest.webmanifest",
    alternates: {
      canonical: "/",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    verification: db.settings.searchConsoleVerification
      ? { google: db.settings.searchConsoleVerification }
      : undefined,
    openGraph: {
      title,
      description,
      url: SITE_URL,
      siteName: SITE_NAME,
      locale: "en_US",
      images: [
        {
          url: ogImage,
          secureUrl: `${SITE_URL}${ogImage.startsWith("/") ? ogImage : `/${ogImage}`}`,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: "GA Tours and Rent a Car — Reliable car rental, airport transfers, private tours, and wedding car hire in Sri Lanka",
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
    icons: customFavicon
      ? {
          icon: [
            { url: "/favicon.ico", sizes: "any" },
            { url: customFavicon },
          ],
          apple: customFavicon,
        }
      : {
          icon: [
            { url: "/favicon.ico", sizes: "48x48 32x32 16x16", type: "image/x-icon" },
            { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
            { url: "/icon-96.png", sizes: "96x96", type: "image/png" },
            { url: "/icon-144.png", sizes: "144x144", type: "image/png" },
            { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
            { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
          ],
          shortcut: "/favicon.ico",
          apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
        },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [db, { config, previewing }, images] = await Promise.all([
    readDbCached(),
    resolveSiteConfig(),
    getSiteImages(),
  ]);
  const cloud = resolveSiteImage(images, "cloudBank");
  const fontVars = `${exo2.variable} ${publicSans.variable} ${urbanist.variable} ${gildaDisplay.variable}`;
  return (
    <html lang="en" className={fontVars} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss(config) + `:root{--ga-cloud-bank:url(${JSON.stringify(cloud)})}` }} />
        {config.splash.enabled && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var d=document.documentElement;var m=document.cookie.match(/(?:^|;\\s*)googtrans=\\/[^/]+\\/([^;]+)/);if(m&&decodeURIComponent(m[1])!=="en"){var h=document.head;["https://translate.google.com","https://translate.googleapis.com","https://www.gstatic.com"].forEach(function(u){var l=document.createElement("link");l.rel="preconnect";l.href=u;if(u.indexOf("gstatic")>-1)l.crossOrigin="anonymous";h.appendChild(l);});var p=document.createElement("link");p.rel="preload";p.as="script";p.href="https://translate.google.com/translate_a/element.js?cb=gaTranslateInit";h.appendChild(p);}if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(location.pathname.indexOf("/admin")===0)return;d.classList.add("ga-splash-boot");setTimeout(function(){d.classList.remove("ga-splash-boot");},6000);}catch(e){}})();`,
            }}
          />
        )}
      </head>
      <body className="min-h-screen flex flex-col bg-surface font-sans text-ink antialiased">
        {previewing && (
          <div style={{ position: "fixed", bottom: 12, left: 12, zIndex: 99999, background: "#141516", color: "#fff", padding: "6px 12px", borderRadius: 999, font: "600 12px sans-serif" }}>
            Previewing unpublished draft
          </div>
        )}
        <LoadingSplash companyName={db.settings.companyName} splash={config.splash} />
        <ScrollRevealObserver />
        <SiteImagesProvider images={images}>{children}</SiteImagesProvider>
      </body>
    </html>
  );
}
