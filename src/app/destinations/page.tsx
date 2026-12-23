import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { getSiteContent } from "@/lib/content";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/destinations");
  const title =
    seo?.title ||
    "Sri Lanka Tour Destinations | Private Sightseeing — GA Tours";
  const description =
    seo?.description ||
    "Explore Sigiriya, Ella, Kandy, Galle, Nuwara Eliya, Mirissa & Yala with private sightseeing tours, hotel transfers, and comfortable tourist vehicles across Sri Lanka.";
  return {
    title,
    description,
    alternates: { canonical: "/destinations" },
    openGraph: { title, description, url: "/destinations", type: "website", images: ["/images/og-preview.jpg"] },
  };
}

export default async function DestinationsPage() {
  const { destinations } = await getSiteContent();
  return (
    <PublicShell theme="destinations">
      <section className="ga-sl-hero py-16 text-ink lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Explore Sri Lanka
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl text-ink">
            Destinations
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            Discover iconic cultural landmarks, cool highland tea estates, wildlife parks, and sun-drenched beaches with private, comfortable transport.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {destinations.map((entry) => (
            <Link
              key={entry.slug}
              href={`/destinations/${entry.slug}`}
              className="group relative overflow-hidden rounded-2xl border border-border-soft bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden">
                {entry.image ? (
                  <img
                    src={entry.image}
                    alt={entry.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-surface-alt" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink backdrop-blur-sm">
                  Explore
                </span>
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <h2 className="font-serif text-xl font-medium leading-tight">
                    {entry.name}
                  </h2>
                  <p className="mt-1 flex items-center gap-1 text-xs text-white/85">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {entry.area}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 rounded-3xl border border-border-soft bg-white p-8 text-center sm:flex-row sm:text-left">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Ready to plan your Sri Lanka itinerary?
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Tell us where you want to go and we&apos;ll match you with the right vehicle and driver.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-forest"
          >
            Inquire Now
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
