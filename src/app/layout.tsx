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

const SITE_URL = "https://www.gatoursandrentacar.com";

const SEO_KEYWORDS = [
  "Car Rental Sri Lanka",
  "Rent a Car Sri Lanka",
  "Vehicle Hire Sri Lanka",
  "Tourism Services Sri Lanka",
  "Wedding Car Hire Sri Lanka",
  "Airport Transfer Sri Lanka",
  "Tourist Transportation Sri Lanka",
  "Event Transportation Sri Lanka",
  "Van Rental Sri Lanka",
  "Private Tours Sri Lanka",
  "Self Drive Car Rental Sri Lanka",
  "Chauffeur Driven Car Rental Sri Lanka",
  "Affordable Car Rental Sri Lanka",
  "Luxury Wedding Cars Sri Lanka",
  "Bridal Car Hire Sri Lanka",
  "Toyota HiAce Van Rental Sri Lanka",
  "Corporate Event Transportation Sri Lanka",
  "VIP Transportation Sri Lanka",
  "Private Driver Sri Lanka",
  "Ambalangoda Rent a Car",
  "Galle Car Rental",
];

export async function generateMetadata(): Promise<Metadata> {
  const [db, { config }, images] = await Promise.all([
    readDbCached(),
    resolveSiteConfig(),
    getSiteImages(),
  ]);
  const homeSeo = db.seo.find((s) => s.path === "/");
  const title =
    homeSeo?.title ||
    "Car Rental, Private Tours & Wedding Vehicle Hire in Sri Lanka | GA Tours";
  const description =
    homeSeo?.description ||
    "GA Tours offers affordable car rental Sri Lanka, self-drive & chauffeur-driven vehicle hire, airport transfers, van rental, private tours, and luxury wedding & event transportation islandwide.";
  const rawOg = homeSeo?.ogImage;
  const ogImage =
    !rawOg ||
    rawOg === "/images/hero-sri-lanka.jpg" ||
    rawOg === "/images/home-hero/full-fleet.webp"
      ? resolveSiteImage(images, "shareImage")
      : rawOg;

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: title,
      template: "%s",
    },
    description,
    keywords: SEO_KEYWORDS,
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
      siteName: "GA Tours and Rent a Car",
      locale: "en_US",
      images: [
        {
          url: ogImage,
          secureUrl: `${SITE_URL}${ogImage.startsWith("/") ? ogImage : `/${ogImage}`}`,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: "GA Tours and Rent a Car — Car rental, tourism van, and luxury wedding vehicle fleet in Sri Lanka",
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


