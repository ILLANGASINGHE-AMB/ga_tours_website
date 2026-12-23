import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { BookJourneyClient } from "@/components/BookJourneyClient";
import { getPublicData } from "@/lib/store";
import type { ServiceSlug } from "@/types/cms";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/book");
  return {
    title: seo?.title || "Book a Journey | GA Tours",
    description:
      seo?.description ||
      "Request a self-drive rental, private Sri Lanka tour, or wedding & event vehicle with GA Tours.",
  };
}

const VALID_SERVICES = new Set<ServiceSlug>([
  "rent-a-car",
  "tourism",
  "wedding-and-events",
]);

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const { service } = await searchParams;
  const data = getPublicData();
  const initialService: ServiceSlug =
    service && VALID_SERVICES.has(service as ServiceSlug)
      ? (service as ServiceSlug)
      : "tourism";

  return (
    <PublicShell>
      <section className="bg-gradient-to-b from-[#f7d9c6] via-[#fbe7da] to-[#fdf0e7] py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Plan Your Trip
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl text-ink">
            Book a Journey
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            Choose a service below to pick your vehicle, travel dates, and submit a booking inquiry directly to our team.
          </p>
        </div>
      </section>

      <section className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <BookJourneyClient
            vehicles={data.vehicles}
            initialService={initialService}
            whatsappByService={{
              "rent-a-car": data.settings.whatsappRentACar || data.settings.whatsappDefault,
              tourism: data.settings.whatsappTourism || data.settings.whatsappDefault,
              "wedding-and-events":
                data.settings.whatsappEvents || data.settings.whatsappDefault,
            }}
          />
        </div>
      </section>
    </PublicShell>
  );
}
