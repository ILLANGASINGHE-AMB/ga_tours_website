import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, MapPin } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { getSiteContent } from "@/lib/content";

// Destinations are edited in the admin, so render on demand instead of at build time.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { destinations } = await getSiteContent();
  const entry = destinations.find((d) => d.slug === slug);
  if (!entry) return { title: "Destination Not Found | GA Tours" };
  return {
    title: `${entry.name} | Destinations | GA Tours`,
    description: entry.description,
  };
}

export default async function DestinationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { destinations } = await getSiteContent();
  const entry = destinations.find((d) => d.slug === slug);
  if (!entry) notFound();

  const related = destinations.filter((d) => d.slug !== entry.slug).slice(0, 4);

  return (
    <PublicShell theme="destinations">
      <section className="ga-sl-hero py-12 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <Link
            href="/destinations"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink/75 transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            All Destinations
          </Link>
          <h1 className="mt-4 font-serif text-4xl font-normal sm:text-5xl text-ink">
            {entry.name}
          </h1>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted">
            <MapPin className="h-4 w-4 text-accent" />
            {entry.area}, Sri Lanka
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 ga-hero-enter">
            <div className="overflow-hidden rounded-3xl border border-border-soft bg-white shadow-sm">
              {entry.heroImage || entry.image ? (
                <img
                  src={entry.heroImage || entry.image}
                  alt={entry.name}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">
                  No image uploaded yet
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-8 ga-hero-enter-delay">
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-ink">
                  About the Destination
                </h2>
                <p className="mt-3 text-base leading-relaxed text-ink-muted">
                  {entry.description}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
                  Travel Highlights
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {entry.highlights.map((highlight) => (
                    <div
                      key={highlight}
                      className="flex items-center gap-2 rounded-2xl border border-border-soft bg-white p-3.5 text-sm font-medium text-ink"
                    >
                      <Compass className="h-4 w-4 shrink-0 text-forest" />
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border-soft bg-white p-5">
                <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">
                  Nearby Attractions
                </h3>
                <p className="mt-1.5 text-sm font-medium text-ink">
                  {entry.nearby.join(" / ")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-forest"
              >
                Plan This Trip
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-ink/20 bg-white px-7 py-3.5 text-sm font-semibold text-ink transition hover:border-ink/40"
              >
                Ask a Question
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-20">
          <h2 className="font-serif text-3xl font-semibold text-ink">
            More Destinations
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/destinations/${item.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-border-soft bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full bg-surface-alt" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <h3 className="font-serif text-lg font-medium leading-tight">
                      {item.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-white/85">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {item.area}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
