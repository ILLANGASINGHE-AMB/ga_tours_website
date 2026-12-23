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

export const dynamic = "force-dynamic";

export default function HomePage() {
  const { settings, services, homepageSections, navigation, vehicles } = getPublicData();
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
        return <AboutGaTours key={id} />;
      case "gallery-preview":
        return <MomentsGallery key={id} />;
      case "contact":
        return <GuidedInquiry key={id} vehicles={vehicles} />;
      default:
        return null;
    }
  }

  return <CinematicLanding
    siteLinks={navigation}
    afterHero={<FreightScroll />}
    beforeDestinations={showWhyChooseUs ? (
      <>
        <ServiceMarquee />
        <WhyGaToursScroll />
      </>
    ) : null}
    footer={<>
      <Footer settings={settings} navItems={navigation} services={services} />
      <FloatingWhatsApp phone={settings.whatsappDefault} companyName={settings.companyName} />
    </>}
  >
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    {homepageSections.filter(item => item.visible).map(item => renderSection(item.id))}
  </CinematicLanding>;
}

