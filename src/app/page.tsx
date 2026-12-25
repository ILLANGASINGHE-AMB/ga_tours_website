import type { Metadata } from "next";
import FreightScroll from "./freight-scroll/FreightScroll";
import { AboutGaTours } from "@/components/AboutGaTours";
import { CinematicLanding } from "@/components/CinematicLanding";
import { GuidedInquiry } from "@/components/contact/GuidedInquiry";
import { FeedbackSlider } from "@/components/FeedbackSlider";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { Footer } from "@/components/Footer";
import { MomentsGallery } from "@/components/MomentsGallery";
import { ServiceMarquee } from "@/components/ServiceMarquee";
import { WhyGaToursScroll } from "@/components/WhyGaToursScroll";
import { getHomePageData, readDbCached } from "@/lib/store";
import { getSiteContent } from "@/lib/content";
import { resolveSiteImage } from "@/lib/siteImages";
import { getAdminSecretPath } from "@/lib/adminPath";
import {
  SITE_NAME,
  SITE_URL,
  SQUARE_LOGO_PATH,
  absoluteUrl,
  buildSocialMetadata,
  isRealProfileUrl,
  resolvePageSeo,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const [db, content] = await Promise.all([readDbCached(), getSiteContent()]);
  const homeSeo = resolvePageSeo("/", db.seo);
  const rawOg = homeSeo.ogImage;
  const ogImage =
    !rawOg ||
    rawOg === "/images/hero-sri-lanka.jpg" ||
    rawOg === "/images/home-hero/full-fleet.webp"
      ? resolveSiteImage(content.images, "shareImage")
      : rawOg;

  return {
    title: homeSeo.title,
    description: homeSeo.description,
    alternates: {
      canonical: "/",
    },
    ...buildSocialMetadata({
      title: homeSeo.title,
      description: homeSeo.description,
      url: SITE_URL,
      image: ogImage,
      imageAlt:
        "GA Tours and Rent a Car — Reliable car rental, airport transfers, private tours, and wedding car hire in Sri Lanka",
    }),
  };
}

export default async function HomePage() {
  const [{ settings, homepageSections, navigation, vehicles, testimonials }, content] =
    await Promise.all([getHomePageData(), getSiteContent()]);
  const services = content.services;
  const shareImageUrl = absoluteUrl(resolveSiteImage(content.images, "shareImage"));
  const squareLogoUrl = absoluteUrl(SQUARE_LOGO_PATH);
  const sameAs = [
    settings.facebookUrl,
    settings.instagramUrl,
    settings.tiktokUrl,
  ].filter(isRealProfileUrl);
  const streetAddress = settings.address?.includes("Berathuduwa")
    ? settings.address
    : "160 Berathuduwa Rd, Ambalangoda";
  const aggregateRating =
    testimonials.length > 0
      ? {
          "@type": "AggregateRating",
          ratingValue: (
            testimonials.reduce((sum, item) => sum + item.rating, 0) / testimonials.length
          ).toFixed(1),
          reviewCount: String(testimonials.length),
          bestRating: "5",
          worstRating: "1",
        }
      : undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["AutoRental", "TravelAgency", "LocalBusiness"],
        "@id": `${SITE_URL}/#business`,
        name: SITE_NAME,
        alternateName: [settings.companyName, "GA Tours Rent a Car"],
        description:
          "Official GA Tours and Rent a Car offering reliable self-drive and chauffeur-driven car rental, daily, weekly and monthly vehicle hire, airport transfers, private tours, and wedding and event transport across Sri Lanka.",
        url: SITE_URL,
        image: [shareImageUrl, squareLogoUrl],
        logo: {
          "@type": "ImageObject",
          url: squareLogoUrl,
          width: 512,
          height: 512,
        },
        telephone: settings.phone,
        email: settings.email,
        ...(settings.mapDirectionsUrl ? { hasMap: settings.mapDirectionsUrl } : {}),
        ...(sameAs.length > 0 ? { sameAs } : {}),
        ...(aggregateRating ? { aggregateRating } : {}),
        priceRange: "$$",
        address: {
          "@type": "PostalAddress",
          streetAddress,
          addressLocality: "Ambalangoda",
          addressRegion: "Southern Province",
          addressCountry: "LK",
        },
        geo: {
          "@type": "GeoCoordinates",
          latitude: 6.2355,
          longitude: 80.0538,
        },
        areaServed: [
          { "@type": "Country", name: "Sri Lanka" },
          "Ambalangoda",
          "Galle",
          "Athurugiriya",
          "Colombo",
          "Negombo",
          "Katunayake",
          "Bandaranaike International Airport (CMB)",
          "Hikkaduwa",
          "Bentota",
          "Kandy",
          "Ella",
          "Sigiriya",
          "Nuwara Eliya",
          "Mirissa",
          "Yala",
        ],
        openingHours: "Mo-Su 06:00-22:00",
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
              "Sunday",
            ],
            opens: "06:00",
            closes: "22:00",
          },
        ],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Rent a Car, Tourism & Event Transport Services in Sri Lanka",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Rent a Car Sri Lanka",
                description:
                  "Affordable daily, weekly, and monthly self-drive and chauffeur-driven car rental across Ambalangoda, Galle, Colombo, and Sri Lanka.",
                url: `${SITE_URL}/rent-a-car`,
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Private Tours & Airport Transfers Sri Lanka",
                description:
                  "Private sightseeing tours, customized itineraries, CMB airport pickup and drop-off, hotel transfers, and tourist transport with experienced drivers.",
                url: `${SITE_URL}/tourism`,
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Wedding Car Hire & Event Transport Sri Lanka",
                description:
                  "Luxury wedding and bridal car hire, uniformed chauffeur service, VIP travel, corporate event transportation, and special occasion rentals.",
                url: `${SITE_URL}/wedding-and-events`,
              },
            },
          ],
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        alternateName: ["GA Tours", "gatoursandrentacar.com"],
        description:
          "Rent a Car, Self-Drive & Chauffeur Car Rental, Airport Transfers, Private Tours & Wedding Car Hire in Sri Lanka",
        inLanguage: "en",
        publisher: { "@id": `${SITE_URL}/#business` },
      },
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: `${SITE_NAME} | Car Rental & Tours in Sri Lanka`,
        description:
          "Official GA Tours and Rent a Car. Reliable self-drive & chauffeur car rental in Ambalangoda, Galle & Sri Lanka. Airport transfers, tours & wedding cars.",
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#business` },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: shareImageUrl,
          width: 1200,
          height: 630,
        },
        thumbnailUrl: shareImageUrl,
      },
    ],
  };

  const showWhyChooseUs = homepageSections.some(item => item.id === "why-choose-us" && item.visible);

  function renderSection(id: string) {
    switch (id) {
      case "services":
      case "why-choose-us":
        return null;
      case "about-preview":
        return <AboutGaTours key={id} content={content.home} />;
      case "gallery-preview":
        return content.moments.length < 1 ? null : <MomentsGallery key={id} collections={content.moments} heading={content.home.momentsHeading} subheading={content.home.momentsSubheading} />;
      case "contact":
        return <GuidedInquiry key={id} vehicles={vehicles} services={services} whatsappNumber={settings.whatsappDefault} headingAs="h2" />;
      default:
        return null;
    }
  }

  return <CinematicLanding
    nav={content.nav}
    heroData={content.hero}
    services={services.map((s) => ({ label: s.shortTitle || s.title, href: s.href }))}
    destinations={content.destinations}
    whatsappNumber={settings.whatsappTourism || settings.whatsappDefault}
    exploreHeading={content.home.exploreHeading}
    viewAllLabel={content.home.exploreViewAllLabel}
    afterHero={<FreightScroll key="freight" content={content.freight} services={services} />}
    beforeDestinations={showWhyChooseUs ? (
      <>
        <ServiceMarquee key="marquee" items={content.marquee} />
        <WhyGaToursScroll key="why" content={content.why} />
      </>
    ) : null}
    footer={<>
      <Footer settings={settings} navItems={navigation} services={services} adminHref={getAdminSecretPath()} />
      <FloatingWhatsApp
        phone={settings.whatsappDefault}
        companyName={settings.companyName}
        callPhone={settings.phone}
        email={settings.email}
        facebookUrl={settings.facebookUrl}
      />
    </>}
  >
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    {homepageSections.filter(item => item.visible).map(item => renderSection(item.id))}
    <FeedbackSlider items={testimonials} />
  </CinematicLanding>;
}
