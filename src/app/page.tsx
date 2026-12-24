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
import { getHomePageData } from "@/lib/store";
import { getSiteContent } from "@/lib/content";
import { resolveSiteImage } from "@/lib/siteImages";
import { getAdminSecretPath } from "@/lib/adminPath";
import { SITE_URL, absoluteUrl, serializeJsonLd } from "@/lib/seo";

export const revalidate = 60;

export default async function HomePage() {
  const [{ settings, homepageSections, navigation, vehicles, testimonials }, content] =
    await Promise.all([getHomePageData(), getSiteContent()]);
  const services = content.services;
  const sameAs = [settings.facebookUrl, settings.instagramUrl, settings.tiktokUrl].filter(
    (u): u is string => Boolean(u && u.trim())
  );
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
        name: "GA Tours and Rent a Car",
        alternateName: settings.companyName,
        description:
          "Affordable car rental Sri Lanka, self-drive and chauffeur-driven vehicle hire, Toyota HiAce van rental, airport transfers, private tours, and luxury wedding and event transportation across Sri Lanka.",
        url: SITE_URL,
        image: absoluteUrl(resolveSiteImage(content.images, "shareImage")),
        logo: absoluteUrl(resolveSiteImage(content.images, "footerLogo")),
        telephone: settings.phone,
        email: settings.email,
        ...(sameAs.length > 0 ? { sameAs } : {}),
        ...(aggregateRating ? { aggregateRating } : {}),
        priceRange: "$$",
        address: {
          "@type": "PostalAddress",
          streetAddress: settings.address,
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
          "Colombo",
          "Bandaranaike International Airport (CMB)",
          "Kandy",
          "Ella",
          "Sigiriya",
          "Nuwara Eliya",
          "Mirissa",
          "Yala",
        ],
        openingHours: "Mo-Su 06:00-22:00",
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Car Rental, Tourism & Event Transport Services in Sri Lanka",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Rent a Car Sri Lanka",
                description:
                  "Daily, weekly, and monthly self-drive and chauffeur-driven car rental with Suzuki Wagon R, sedans, SUVs, and family vehicles.",
                url: `${SITE_URL}/rent-a-car`,
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Tourism Services, Private Tours & Airport Transfers Sri Lanka",
                description:
                  "Private sightseeing tours, customized tour packages, CMB airport pickup and drop-off, hotel transfers, and tourist van rental with driver.",
                url: `${SITE_URL}/tourism`,
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Wedding Car Hire & Event Transportation Sri Lanka",
                description:
                  "Luxury bridal car hire, Mercedes-Benz and Toyota Prado wedding cars, chauffeur service, corporate event transportation, and VIP transport.",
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
        name: "GA Tours and Rent a Car",
        description:
          "Car Rental Sri Lanka, Private Tours, Airport Transfers & Wedding Car Hire",
        publisher: { "@id": `${SITE_URL}/#business` },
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

