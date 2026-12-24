import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { AboutPhotoStack } from "@/components/AboutPhotoStack";
import { getPublicData, readDbCached } from "@/lib/store";
import { getSiteContent } from "@/lib/content";
import { SITE_URL, buildBreadcrumbNode, serializeJsonLd } from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const seo = db.seo.find((s) => s.path === "/about" || s.path === "/about-us");
  const title = seo?.title || "About GA Tours | Trusted Car Rental & Tourism Operator in Sri Lanka";
  const description =
    seo?.description ||
    "Learn about GA Tours and Rent a Car in Ambalangoda & Galle — reliable car rental Sri Lanka, private driver tourism services, airport transfers, and luxury wedding & event transportation islandwide.";
  return {
    title,
    description,
    alternates: { canonical: "/about" },
    openGraph: { title, description, url: "/about", type: "website", images: ["/images/og-preview.jpg"] },
    twitter: { card: "summary_large_image", title, description, images: ["/images/og-preview.jpg"] },
  };
}

export default async function AboutPage() {
  const [{ settings }, { aboutPage: about }] = await Promise.all([
    getPublicData(),
    getSiteContent(),
  ]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbNode([
        { name: "Home", path: "/" },
        { name: "About Us", path: "/about" },
      ]),
      {
        "@type": "AboutPage",
        name: about.headline || "About GA Tours Sri Lanka",
        url: `${SITE_URL}/about`,
        mainEntity: { "@id": `${SITE_URL}/#business` },
      },
    ],
  };

  return (
    <PublicShell theme="about">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <section className="ga-sl-hero py-16 text-ink lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            {about.eyebrow}
          </p>
          <h1 className="mt-3 max-w-3xl font-serif text-4xl font-normal leading-tight sm:text-5xl text-ink">
            {about.headline}
          </h1>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5 text-base leading-relaxed text-ink-muted">
            {about.story.split("\n\n").map((para, i) => (
              <p key={i}>{para}</p>
            ))}

            <div className="mt-8 rounded-2xl border border-border-soft bg-white p-6">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 text-forest shrink-0" />
                <div>
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {about.coverageTitle}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{settings.serviceArea}</p>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <Link
                href="/our-fleet"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-forest"
              >
                {about.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <AboutPhotoStack
              photos={
                about.photos && about.photos.length > 0
                  ? about.photos
                  : [
                      ...(about.photoFront ? [{ url: about.photoFront, alt: about.photoFrontAlt }] : []),
                      ...(about.photoBack ? [{ url: about.photoBack, alt: about.photoBackAlt }] : []),
                    ]
              }
            />
            <div className="grid grid-cols-2 gap-4">
              {about.stats.map((st) => (
                <div
                  key={st.label}
                  className="rounded-2xl border border-border-soft bg-white p-5 text-center"
                >
                  <p className="font-serif text-2xl font-semibold text-ink">
                    {st.value}
                  </p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wider text-ink-muted">
                    {st.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
