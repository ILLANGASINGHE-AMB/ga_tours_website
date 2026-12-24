import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Compass, MapPin } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { DestinationPhotoGallery } from "@/components/DestinationPhotoGallery";
import { DestinationTripPlanner } from "@/components/DestinationTripPlanner";
import { getSiteContent } from "@/lib/content";
import { absoluteUrl, buildBreadcrumbNode, serializeJsonLd } from "@/lib/seo";
import { getPublicData } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { destinations } = await getSiteContent();
  const entry = destinations.find((d) => d.slug === slug);
  if (!entry) {
    return {
      title: "Destination Not Found | GA Tours",
      robots: { index: false, follow: false },
    };
  }
  const title = `${entry.name} | Destinations | GA Tours`;
  const canonicalPath = `/destinations/${entry.slug}`;
  const ogImage = entry.heroImage || entry.image || "/images/og-preview.jpg";
  return {
    title,
    description: entry.description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description: entry.description,
      url: canonicalPath,
      type: "website",
      images: [{ url: ogImage, alt: `${entry.name}, ${entry.area} — Sri Lanka` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: entry.description,
      images: [ogImage],
    },
  };
}

export default async function DestinationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ destinations }, { settings }] = await Promise.all([
    getSiteContent(),
    getPublicData(),
  ]);
  const entry = destinations.find((d) => d.slug === slug);
  if (!entry) notFound();

  const related = destinations.filter((d) => d.slug !== entry.slug).slice(0, 4);
  const whatsappNumber = settings.whatsappTourism || settings.whatsappDefault;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Destinations", path: "/destinations" },
        { name: entry.name, path: `/destinations/${entry.slug}` },
      ]),
      {
        "@type": "TouristDestination",
        name: entry.name,
        description: entry.description,
        url: absoluteUrl(`/destinations/${entry.slug}`),
        ...(entry.heroImage || entry.image
          ? { image: absoluteUrl(entry.heroImage || entry.image) }
          : {}),
        containedInPlace: {
          "@type": "Country",
          name: "Sri Lanka",
        },
      },
    ],
  };

  return (
    <PublicShell theme="destinations">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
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
            <DestinationPhotoGallery destination={entry} />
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

              {entry.highlights.length > 0 && (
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
              )}

              {entry.nearby.length > 0 && (
                <div className="rounded-2xl border border-border-soft bg-white p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">
                    Nearby Attractions
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-ink">
                    {entry.nearby.join(" / ")}
                  </p>
                </div>
              )}
            </div>

            <DestinationTripPlanner
              destination={entry}
              whatsappNumber={whatsappNumber}
            />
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
