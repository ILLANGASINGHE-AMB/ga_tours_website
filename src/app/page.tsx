import FreightScroll from "./freight-scroll/FreightScroll";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { AboutGaTours } from "@/components/AboutGaTours";
import { CinematicLanding } from "@/components/CinematicLanding";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { Footer } from "@/components/Footer";
import { MomentsGallery } from "@/components/MomentsGallery";
import { ServiceMarquee } from "@/components/ServiceMarquee";
import { WhyGaToursScroll } from "@/components/WhyGaToursScroll";
import { getPublicData } from "@/lib/store";
import { getSiteContent } from "@/lib/content";
import { buildWhatsAppUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const section = "mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24";
const eyebrow = "text-xs font-bold uppercase tracking-[0.2em] text-accent-dark";
const heading = "mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl";

export default async function HomePage() {
  const { settings, homepageSections, navigation } = getPublicData();
  const content = await getSiteContent();
  const services = content.services;
  const waUrl = buildWhatsAppUrl(settings.whatsappDefault, `Hello ${settings.companyName}, I would like to inquire about booking a vehicle.`);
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
        return <section key={id} className={section + " grid gap-12 lg:grid-cols-12"}>
          <div className="lg:col-span-5">
            <p className={eyebrow}>Contact Us</p><h2 className={heading}>Ready to plan your next trip?</h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">Reach us by phone, WhatsApp, or email.</p>
            <div className="mt-8 space-y-4">
              <div className="flex gap-3.5 rounded-2xl border border-border-soft bg-white p-4">
                <Phone className="mt-0.5 size-5 text-forest" /><div><p className="text-xs font-bold uppercase text-ink-muted">Phone</p><a href={"tel:" + settings.phone} className="text-sm font-semibold hover:text-forest">{settings.phone}</a></div>
              </div>
              <div className="flex gap-3.5 rounded-2xl border border-border-soft bg-white p-4">
                <Mail className="mt-0.5 size-5 text-forest" /><div><p className="text-xs font-bold uppercase text-ink-muted">Email</p><a href={"mailto:" + settings.email} className="break-all text-sm font-semibold hover:text-forest">{settings.email}</a></div>
              </div>
              <div className="flex gap-3.5 rounded-2xl border border-border-soft bg-white p-4">
                <MapPin className="mt-0.5 size-5 text-forest" /><div><p className="text-xs font-bold uppercase text-ink-muted">Location</p><p className="text-sm font-semibold">{settings.address}</p><p className="text-xs text-ink-muted">{settings.businessHours}</p></div>
              </div>
            </div>
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-full bg-whatsapp px-6 py-3 text-sm font-semibold text-white shadow-md hover:brightness-105"><MessageCircle className="size-4" />Chat on WhatsApp Now</a>
          </div>
          <div className="lg:col-span-7"><div className="overflow-hidden rounded-3xl border border-border-soft bg-white shadow-sm lg:h-full">
  {settings.mapEmbedUrl ? (
    <iframe
      title="GA Tours Location Map"
      src={settings.mapEmbedUrl}
      className="h-[340px] w-full border-0 lg:h-full lg:min-h-[420px]"
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  ) : null}
</div></div>
        </section>;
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
      <FloatingWhatsApp phone={settings.whatsappDefault} companyName={settings.companyName} label={content.hero.whatsappLabel} />
    </>}
  >
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    {homepageSections.filter(item => item.visible).map(item => renderSection(item.id))}
  </CinematicLanding>;
}

