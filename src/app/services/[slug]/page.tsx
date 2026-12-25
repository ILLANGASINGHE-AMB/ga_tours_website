import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { InquiryCta } from "@/components/InquiryCta";
import { getSiteContent } from "@/lib/content";
import { SITE_URL, absoluteUrl, buildBreadcrumbNode, serializeJsonLd } from "@/lib/seo";
import { getPublicData } from "@/lib/store";
import { buildWhatsAppUrl } from "@/lib/utils";
import { hasDistinctForeignPrice } from "@/lib/pricing";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === slug);
  if (!service) {
    return {
      title: "Service not found | GA Tours",
      robots: { index: false, follow: false },
    };
  }
  const title = `${service.title} | GA Tours`;
  const description = service.summary || service.description;
  const canonicalPath = service.href.startsWith("/") ? service.href : `/services/${service.slug}`;
  const ogImage = service.image || "/images/og-preview.jpg";
  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      type: "website",
      images: [{ url: ogImage, alt: service.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const [{ services }, { settings, vehicles }] = await Promise.all([
    getSiteContent(),
    getPublicData(),
  ]);
  const service = services.find((s) => s.slug === slug);
  if (!service) notFound();
  // Services with their own dedicated page keep it.
  if (!service.href.startsWith("/services/")) redirect(service.href);

  const serviceVehicles = vehicles.filter((v) => v.service === service.slug);
  const whatsapp = service.whatsappNumber || settings.whatsappDefault;
  const sections = service.sections || [];
  const requirements = service.requirements || [];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: service.title, path: `/services/${service.slug}` },
      ]),
      {
        "@type": "Service",
        name: service.title,
        description: service.summary || service.description,
        url: absoluteUrl(`/services/${service.slug}`),
        provider: { "@id": `${SITE_URL}/#business` },
        areaServed: { "@type": "Country", name: "Sri Lanka" },
      },
    ],
  };

  return (
    <PublicShell theme="tourism">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <section className="ga-sl-hero text-ink">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div className="ga-hero-enter">
            {service.badge && (
              <span className="inline-block rounded-full border border-accent/30 bg-white/75 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                {service.badge}
              </span>
            )}
            <h1 className="mt-4 font-serif text-4xl font-normal text-ink sm:text-5xl">
              {service.title}
            </h1>
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink-muted">
              {service.description || service.summary}
            </p>
            {service.highlights.length > 0 && (
              <ul className="mt-6 space-y-2.5 text-sm text-ink/90">
                {service.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="overflow-hidden rounded-3xl shadow-2xl ga-hero-enter-delay">
            {service.image ? (
              <img
                src={service.image}
                alt={service.title}
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">
                No image uploaded yet
              </div>
            )}
          </div>
        </div>
      </section>

      {sections.length > 0 && (
        <section className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6 lg:px-8">
          {sections.map((sec, idx) => (
            <div
              key={sec.id || `${sec.title}-${idx}`}
              className="grid items-center gap-8 rounded-3xl border border-border-soft bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-12"
            >
              {sec.image && (
                <div className={`overflow-hidden rounded-2xl lg:col-span-5 ${idx % 2 === 1 ? "lg:order-2" : ""}`}>
                  <img
                    src={sec.image}
                    alt={sec.title}
                    className="aspect-[4/3] w-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              <div className={sec.image ? "lg:col-span-7" : "lg:col-span-12"}>
                <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  {sec.title}
                </h2>
                {sec.description && (
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-muted sm:text-base">
                    {sec.description}
                  </p>
                )}
                {sec.points && sec.points.length > 0 && (
                  <ul className="mt-4 space-y-2 text-sm text-ink/90">
                    {sec.points.map((pt, pIdx) => (
                      <li key={`${sec.id}-pt-${pIdx}`} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {serviceVehicles.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="font-serif text-3xl font-semibold text-ink">
            Available Vehicles
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {serviceVehicles.map((v) => {
              const waHref = buildWhatsAppUrl(
                whatsapp,
                `Hello GA Tours, I would like to inquire about ${v.name} under ${service.title}.`,
              );
              return (
                <article
                  key={v.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-border-soft bg-white shadow-sm"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-surface-alt">
                    {v.image ? (
                      <img
                        src={v.image}
                        alt={v.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-ink">
                        {v.name}
                      </h3>
                      {(v.startingPrice || v.startingPriceForeign) && (
                        <span className="text-right text-xs font-bold text-accent">
                          {hasDistinctForeignPrice(v)
                            ? `Local: ${v.startingPrice || "On Request"} / Foreign: ${v.startingPriceForeign}`
                            : v.startingPrice || v.startingPriceForeign}
                        </span>
                      )}
                    </div>
                    {v.tagline && (
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        {v.tagline}
                      </p>
                    )}
                    <p className="mt-3 text-[11px] font-medium text-ink-muted">
                      {[v.specs.capacity, v.specs.transmission, v.specs.fuelType]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-whatsapp px-5 py-2.5 text-xs font-semibold text-white transition hover:brightness-105"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Inquire on WhatsApp
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {service.useCases.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-border-soft bg-white p-7">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              What we offer
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {service.useCases.map((uc) => (
                <div
                  key={uc}
                  className="flex items-center gap-2.5 rounded-xl bg-surface px-4 py-3 text-sm font-medium text-ink"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-forest" />
                  {uc}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {requirements.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-border-soft bg-white p-7">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Requirements &amp; Conditions
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-ink/90">
              {requirements.map((req) => (
                <li key={req} className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <InquiryCta
            whatsapp={whatsapp}
            subject={service.shortTitle || service.title}
          />
        </div>
      </section>
    </PublicShell>
  );
}
