import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Sparkles } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { VehicleCard } from "@/components/VehicleCard";
import { InquiryCta } from "@/components/InquiryCta";
import { getSiteContent } from "@/lib/content";
import { FaqAccordion } from "@/components/FaqAccordion";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/wedding-and-events");
  return {
    title: seo?.title || "Wedding & Events | GA Tours",
    description: seo?.description,
  };
}

export default async function WeddingAndEventsPage() {
  const data = getPublicData();
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === "wedding-and-events");
  if (!service) notFound();
  const vehicles = data.vehicles.filter((v) => v.service === "wedding-and-events");
  const faqs = data.faqs.filter((f) => f.service === "wedding-and-events" || f.service === "general");

  return (
    <PublicShell theme="wedding-and-events">
      <section className="ga-sl-hero text-ink">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div className="ga-hero-enter">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-white/75 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              <Sparkles className="h-3.5 w-3.5" />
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
              alt="Mercedes-Benz Wedding Car Hire"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
            Prestige Fleet
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">
            Mercedes-Benz Sedan & Toyota Prado
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Because wedding routes, waiting hours, and styling preferences vary, we prepare custom quotations tailored to your exact occasion.
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-2.5">
          {service.useCases.map((uc) => (
            <span
              key={uc}
              className="rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold text-ink"
            >
              {uc}
            </span>
          ))}
        </div>
      </section>

      <section className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <InquiryCta
            whatsapp={data.settings.whatsappEvents || data.settings.whatsappDefault}
            subject="wedding or event vehicle hire"
          />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <h2 className="font-serif text-3xl font-semibold text-ink">
            Event Hire FAQs
          </h2>
        </div>
        <FaqAccordion items={faqs} />
      </section>
    </PublicShell>
  );
}
