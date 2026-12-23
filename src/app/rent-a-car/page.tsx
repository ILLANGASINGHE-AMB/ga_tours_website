import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { VehicleCard } from "@/components/VehicleCard";
import { InquiryCta } from "@/components/InquiryCta";
import { getSiteContent } from "@/lib/content";
import { FaqAccordion } from "@/components/FaqAccordion";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/rent-a-car");
  return {
    title: seo?.title || "Rent a Car | GA Tours",
    description: seo?.description,
  };
}

export default async function RentACarPage() {
  const data = getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "rent-a-car");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "rent-a-car");
  const faqs = data.faqs.filter((f) => f.service === "rent-a-car" || f.service === "general");

  return (
    <PublicShell theme="rent-a-car">
      {/* Hero Banner */}
      <section className="ga-sl-hero text-ink">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div className="ga-hero-enter">
            <span className="inline-block rounded-full border border-accent/30 bg-white/75 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              {service.badge}
            </span>
            <h1 className="mt-4 font-serif text-4xl font-normal sm:text-5xl text-ink">
              {service.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-muted">
              {service.description}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-ink/90">
              {service.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                  {h}
                </li>
              ))}
            </ul>
          </div>
          <div className="overflow-hidden rounded-3xl shadow-2xl ga-hero-enter-delay">
            <img
              src={service.image}
              alt="Suzuki Wagon R Rent a Car"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Vehicles */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
            Available Units
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
            Our Suzuki Wagon R Fleet
          </h2>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </div>
      </section>

      {/* Requirements + Booking Form */}
      <section className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-border-soft bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-semibold text-ink">
                Eligibility & Documents
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-ink-muted">
                {(service.requirements || []).map((req) => (
                  <li key={req} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl bg-forest p-6 text-white">
              <h3 className="font-serif text-xl font-semibold">Ideal For</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {service.useCases.map((uc) => (
                  <span
                    key={uc}
                    className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90"
                  >
                    {uc}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div>
            <InquiryCta
              whatsapp={data.settings.whatsappRentACar || data.settings.whatsappDefault}
              subject="renting a car"
            />
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-8 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
            Helpful Answers
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
            Rent a Car FAQs
          </h2>
        </div>
        <FaqAccordion items={faqs} />
      </section>
    </PublicShell>
  );
}
