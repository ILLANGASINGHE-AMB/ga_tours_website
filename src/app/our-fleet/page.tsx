import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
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
      <section className="bg-ink py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Complete Fleet
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold sm:text-5xl">
            Our Vehicles
          </h1>
          <p className="mt-4 max-w-2xl text-base text-white/75">
            Filter and explore every vehicle available for self-drive rentals, private tourism transport, and wedding & special event hire.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <FleetExplorer vehicles={data.vehicles} />
      </section>
    </PublicShell>
  );
}
