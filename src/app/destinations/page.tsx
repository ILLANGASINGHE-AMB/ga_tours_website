import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, MapPin, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { DestinationsCatalog } from "@/components/DestinationsCatalog";
import { getSiteContent } from "@/lib/content";
import {
  SITE_URL,
  absoluteUrl,
  buildBreadcrumbNode,
  buildSocialMetadata,
  resolvePageSeo,
  serializeJsonLd,
} from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const { title, description, ogImage } = resolvePageSeo("/destinations", db.seo);
  return {
    title,
    description,
    alternates: { canonical: "/destinations" },
    ...buildSocialMetadata({ title, description, url: "/destinations", image: ogImage }),
  };
}

export default async function DestinationsPage() {
  const [{ destinations }, { settings }] = await Promise.all([
    getSiteContent(),
    getPublicData(),
  ]);
  const whatsappNumber = settings.whatsappTourism || settings.whatsappDefault;
  const structuredJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Destinations", path: "/destinations" },
      ]),
      {
        "@type": "CollectionPage",
        name: "Destinations",
        url: `${SITE_URL}/destinations`,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: destinations.map((d, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: d.name,
            url: absoluteUrl(`/destinations/${d.slug}`),
          })),
        },
      },
    ],
  };
  return (
    <PublicShell theme="destinations">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredJsonLd) }}
      />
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

      <section data-no-reveal className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <DestinationsCatalog destinations={destinations} whatsappNumber={whatsappNumber} />

        <div className="mt-14 rounded-3xl border border-border-soft bg-white p-8 shadow-sm lg:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
                Island-Wide Private Travel
              </p>
              <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                Explore Sri Lanka at Your Own Pace
              </h2>
              <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                From the ancient rock fortress of Sigiriya and the sacred Temple of the Tooth in Kandy to the misty tea hills of Nuwara Eliya, Ella&apos;s Nine Arch Bridge, and Horton Plains, Sri Lanka offers extraordinary landscapes within a single journey. Travel south along golden shores to historic Galle Fort and Mirissa Beach, or spot elephants and leopards on safari in Yala National Park.
              </p>
              <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                With GA Tours, every trip is private and tailored to your schedule—complete with comfortable air-conditioned vehicles, punctual hotel or CMB airport pickups, and friendly local drivers who know the best scenic routes and viewpoints.
              </p>
            </div>

            <div className="lg:col-span-5 grid gap-3">
              <div className="flex items-start gap-3 rounded-2xl border border-border-soft bg-surface/70 p-4">
                <Compass className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <div>
                  <h3 className="text-sm font-bold text-ink">Customized Itineraries</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Combine cultural sites, hill-country trains, beaches, and wildlife parks in one flexible route.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-border-soft bg-surface/70 p-4">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <div>
                  <h3 className="text-sm font-bold text-ink">Door-to-Door Pickups</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Direct transfers from Bandaranaike International Airport (CMB), Colombo, Galle, Ambalangoda, and hotels islandwide.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-border-soft bg-surface/70 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <div>
                  <h3 className="text-sm font-bold text-ink">Experienced Local Drivers</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Reliable chauffeur-driven comfort in clean, inspected cars, hybrid hatchbacks, and Toyota HiAce tour vans.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-3xl border border-border-soft bg-white p-8 text-center sm:flex-row sm:text-left">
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
