import FreightScroll from "./freight-scroll/FreightScroll";
import { AboutGaTours } from "@/components/AboutGaTours";
import { CinematicLanding } from "@/components/CinematicLanding";
import { GuidedInquiry } from "@/components/contact/GuidedInquiry";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { Footer } from "@/components/Footer";
import { MomentsGallery } from "@/components/MomentsGallery";
import { ServiceMarquee } from "@/components/ServiceMarquee";
import { WhyGaToursScroll } from "@/components/WhyGaToursScroll";
import { getPublicData } from "@/lib/store";
import { getSiteContent } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { settings, homepageSections, navigation, vehicles } = await getPublicData();
  const content = await getSiteContent();
  const services = content.services;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.companyName,
    description: settings.tagline,
    telephone: settings.phone,
    email: settings.email,
    address: { "@type": "PostalAddress", streetAddress: settings.address, addressCountry: "LK" },
    areaServed: settings.serviceArea,
    openingHours: settings.businessHours,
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
        return <GuidedInquiry key={id} vehicles={vehicles} whatsappNumber={settings.whatsappDefault} />;
      default:
        return null;
    }
  }

  return <CinematicLanding
    nav={content.nav}
    heroData={content.hero}
    services={services.map((s) => ({ label: s.shortTitle || s.title, href: s.href }))}
    destinations={content.destinations}
    exploreHeading={content.home.exploreHeading}
    viewAllLabel={content.home.exploreViewAllLabel}
    afterHero={<FreightScroll content={content.freight} />}
    beforeDestinations={showWhyChooseUs ? (
      <>
        <ServiceMarquee items={content.marquee} />
        <WhyGaToursScroll content={content.why} />
      </>
    ) : null}
    footer={<>
      <Footer settings={settings} navItems={navigation} services={services} />
      <FloatingWhatsApp
        phone={settings.whatsappDefault}
        companyName={settings.companyName}
        callPhone={settings.phone}
        email={settings.email}
        facebookUrl={settings.facebookUrl}
      />
    </>}
  >
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    {homepageSections.filter(item => item.visible).map(item => renderSection(item.id))}
  </CinematicLanding>;
}

