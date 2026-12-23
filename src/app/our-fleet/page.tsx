import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { FleetAccordion } from "@/components/FleetAccordion";
import { FleetExplorer } from "@/components/FleetExplorer";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/our-fleet");
  return {
    title: seo?.title || "Our Fleet | GA Tours",
    description: seo?.description,
  };
}

export default function OurFleetPage() {
  const data = getPublicData();
  return (
    <PublicShell>
      <section className="bg-gradient-to-b from-[#f7d9c6] via-[#fbe7da] to-[#fdf0e7] py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Complete Fleet
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl text-ink">
            Our Vehicles
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            Filter and explore every vehicle available for self-drive rentals, private tourism transport, and wedding & special event hire.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <FleetAccordion vehicles={data.vehicles} />
        <FleetExplorer vehicles={data.vehicles} />
      </section>
    </PublicShell>
  );
}
