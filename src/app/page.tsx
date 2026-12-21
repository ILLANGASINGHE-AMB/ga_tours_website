import Link from "next/link";
import {
  ArrowRight,
  Award,
  Car,
  Clock,
  Compass,
  Mail,
  MapPin,
  Phone,
  Shield,
  Sparkles,
  Star,
  MessageCircle,
} from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { VehicleCard } from "@/components/VehicleCard";
import { ContactForm } from "@/components/ContactForm";
import { getPublicData } from "@/lib/store";
import { buildWhatsAppUrl, formatServiceName } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ICON_MAP = {
  shield: Shield,
  clock: Clock,
  sparkles: Sparkles,
  car: Car,
  award: Award,
  compass: Compass,
};

export default function HomePage() {
  const data = getPublicData();
  const { settings, hero, homepageSections, services, vehicles, whyChooseUs, testimonials, gallery } = data;

  const featuredVehicles = vehicles.filter((v) => v.featured);
  const displayFeatured = featuredVehicles.length > 0 ? featuredVehicles.slice(0, 6) : vehicles.slice(0, 6);
  const previewGallery = gallery.filter((g) => g.featured).slice(0, 6);
  const waUrl = buildWhatsAppUrl(
    settings.whatsappDefault,
    `Hello ${settings.companyName}, I would like to inquire about booking a vehicle.`
  );

  // LocalBusiness structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.companyName,
    description: settings.tagline,
    telephone: settings.phone,
    email: settings.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: settings.address,
      addressCountry: "LK",
    },
    areaServed: settings.serviceArea,
    openingHours: settings.businessHours,
  };

  const renderSection = (id: string) => {
    switch (id) {
      case "hero":
        return (
          <section key="hero" className="relative overflow-hidden bg-ink text-white">
            <img
              src={hero.image}
              alt={hero.headline}
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/60 to-ink/20" />
            <div className="relative mx-auto flex min-h-[580px] max-w-7xl items-center px-4 py-24 sm:px-6 lg:min-h-[640px] lg:px-8">
              <div
                className={`max-w-2xl animate-fade-up ${
                  hero.alignment === "center" ? "mx-auto text-center" : ""
                }`}
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent backdrop-blur-sm">
                  {hero.eyebrow}
                </span>
                <h1 className="mt-6 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl">
                  {hero.headline}
                </h1>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
                  {hero.subheadline}
                </p>
                <div
                  className={`mt-9 flex flex-wrap gap-3.5 ${
                    hero.alignment === "center" ? "justify-center" : ""
                  }`}
                >
                  <Link
                    href={hero.primaryCtaLink}
                    className="inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-sm font-bold text-ink shadow-lg transition hover:brightness-110"
                  >
                    {hero.primaryCtaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={hero.secondaryCtaLink}
                    className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white hover:text-ink"
                  >
                    {hero.secondaryCtaLabel}
                  </Link>
                </div>

                <div className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/15 pt-7">
                  <div>
                    <p className="font-serif text-2xl font-semibold text-white">6</p>
                    <p className="text-[11px] uppercase tracking-wider text-white/65">Curated Vehicles</p>
                  </div>
                  <div>
                    <p className="font-serif text-2xl font-semibold text-white">3</p>
                    <p className="text-[11px] uppercase tracking-wider text-white/65">Core Services</p>
                  </div>
                  <div>
                    <p className="font-serif text-2xl font-semibold text-white">24/7</p>
                    <p className="text-[11px] uppercase tracking-wider text-white/65">Airport Support</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      case "services":
        return (
          <section key="services" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
                  Our Services
                </p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                  Tailored mobility for every journey
                </h2>
              </div>
              <p className="max-w-md text-sm text-ink-muted">
                From economical daily self-drive cars to islandwide tourism vans and executive bridal arrivals.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {services.map((service) => (
                <article
                  key={service.slug}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-border-soft bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-surface-alt">
                    <img
                      src={service.image}
                      alt={service.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink">
                      {service.badge}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-7">
                    <h3 className="font-serif text-2xl font-semibold text-ink">
                      {service.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                      {service.summary}
                    </p>
                    <div className="mt-6 pt-2 mt-auto">
                      <Link
                        href={service.href}
                        className="inline-flex items-center gap-2 text-sm font-bold text-forest transition hover:gap-3"
                      >
                        {service.ctaLabel}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );

      case "featured-vehicles":
        return (
          <section key="featured-vehicles" className="bg-surface-alt py-20 lg:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
                    Our Fleet
                  </p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                    Featured Vehicles
                  </h2>
                </div>
                <Link
                  href="/our-fleet"
                  className="inline-flex items-center gap-2 rounded-full border border-ink bg-white px-5 py-2.5 text-xs font-semibold text-ink transition hover:bg-ink hover:text-white self-start"
                >
                  View All {vehicles.length} Vehicles
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {displayFeatured.map((vehicle) => (
                  <VehicleCard key={vehicle.id} vehicle={vehicle} />
                ))}
              </div>
            </div>
          </section>
        );

      case "why-choose-us":
        return (
          <section key="why-choose-us" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
                Why Choose {settings.companyName}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                Built around comfort, safety, and trust
              </h2>
            </div>
            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {whyChooseUs.map((item) => {
                const Icon = ICON_MAP[item.icon] || Sparkles;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-border-soft bg-white p-7 transition hover:border-forest/30 hover:shadow-sm"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 font-serif text-xl font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        );

      case "about-preview":
        return (
          <section key="about-preview" className="bg-forest text-white">
            <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
                  About {settings.companyName}
                </p>
                <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
                  {settings.aboutHeadline}
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-white/80 sm:text-base">
                  {settings.aboutStory.split("\n\n")[0]}
                </p>
                <div className="mt-8 grid grid-cols-2 gap-6 border-t border-white/15 pt-7 sm:grid-cols-4">
                  {settings.aboutStats.map((st) => (
                    <div key={st.label}>
                      <p className="font-serif text-xl font-semibold text-accent">
                        {st.value}
                      </p>
                      <p className="mt-1 text-[11px] uppercase tracking-wider text-white/70">
                        {st.label}
                      </p>
                    </div>
                  ))}
                </div>
                <Link
                  href="/about-us"
                  className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:bg-accent hover:text-ink"
                >
                  Read Our Story
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="relative overflow-hidden rounded-3xl shadow-2xl">
                <img
                  src="/images/tourism-highlands.jpg"
                  alt="Scenic Sri Lanka highlands travel route"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </section>
        );

      case "testimonials":
        return (
          <section key="testimonials" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
                  Customer Feedback
                </p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                  Trusted by travelers & families
                </h2>
              </div>
              <Link
                href="/feedback"
                className="text-sm font-bold text-forest hover:underline self-start"
              >
                Leave a review →
              </Link>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {testimonials.slice(0, 3).map((t) => (
                <blockquote
                  key={t.id}
                  className="flex flex-col rounded-3xl border border-border-soft bg-white p-7 shadow-sm"
                >
                  <div className="flex items-center gap-1">
                    {Array.from({ length: t.rating }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-accent text-accent" />
                    ))}
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-muted">
                    “{t.message}”
                  </p>
                  <footer className="mt-6 border-t border-border-soft pt-4">
                    <p className="text-sm font-bold text-ink">{t.customerName}</p>
                    <p className="text-xs text-ink-muted">
                      {t.location} · {formatServiceName(t.service)}
                    </p>
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>
        );

      case "gallery-preview":
        return (
          <section key="gallery-preview" className="bg-surface-alt py-20 lg:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
                    Gallery
                  </p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                    Vehicles, tours & wedding moments
                  </h2>
                </div>
                <Link
                  href="/gallery"
                  className="inline-flex items-center gap-2 rounded-full border border-ink bg-white px-5 py-2.5 text-xs font-semibold text-ink transition hover:bg-ink hover:text-white self-start"
                >
                  View Full Gallery
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {previewGallery.map((item) => (
                  <Link
                    key={item.id}
                    href="/gallery"
                    className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-white shadow-sm"
                  >
                    <img
                      src={item.image}
                      alt={item.alt || item.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-transparent opacity-90" />
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent">
                        {item.category}
                      </span>
                      <p className="font-serif text-lg font-medium">{item.title}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );

      case "contact":
        return (
          <section key="contact" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
                  Contact Us
                </p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                  Ready to plan your next trip?
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                  Reach us directly by phone, WhatsApp, or email—or send an inquiry using the form and we will reply promptly.
                </p>

                <div className="mt-8 space-y-4">
                  <div className="flex items-start gap-3.5 rounded-2xl border border-border-soft bg-white p-4">
                    <Phone className="mt-0.5 h-5 w-5 text-forest" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Phone</p>
                      <a href={`tel:${settings.phone}`} className="text-sm font-semibold text-ink hover:text-forest">
                        {settings.phone}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-border-soft bg-white p-4">
                    <Mail className="mt-0.5 h-5 w-5 text-forest" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Email</p>
                      <a href={`mailto:${settings.email}`} className="text-sm font-semibold text-ink hover:text-forest">
                        {settings.email}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-2xl border border-border-soft bg-white p-4">
                    <MapPin className="mt-0.5 h-5 w-5 text-forest" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Location</p>
                      <p className="text-sm font-semibold text-ink">{settings.address}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">{settings.businessHours}</p>
                    </div>
                  </div>
                </div>

                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-2.5 rounded-full bg-whatsapp px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp Now
                </a>
              </div>
              <div className="lg:col-span-7">
                <ContactForm />
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {homepageSections
        .filter((s) => s.visible)
        .map((section) => renderSection(section.id))}
    </PublicShell>
  );
}
