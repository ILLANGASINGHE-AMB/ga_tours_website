import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { GalleryGrid } from "@/components/GalleryGrid";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const seo = data.seo.find((s) => s.path === "/gallery");
  const title =
    seo?.title ||
    "Gallery | Rental Cars, Tour Vans & Wedding Fleet — GA Tours Sri Lanka";
  const description =
    seo?.description ||
    "Browse photos of our Sri Lanka car rental vehicles, Toyota HiAce tourism vans, bridal wedding cars, and executive event fleet.";
  return {
    title,
    description,
    alternates: { canonical: "/gallery" },
    openGraph: { title, description, url: "/gallery", type: "website", images: ["/images/og-preview.jpg"] },
  };
}

export default async function GalleryPage() {
  const { gallery } = await getPublicData();

  return (
    <PublicShell theme="gallery">
      <section className="ga-sl-hero py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <h1 className="font-serif text-4xl font-normal sm:text-5xl text-ink">
            Company Gallery
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            Browse curated photographs of our vehicles, Sri Lanka tourism routes, wedding arrivals, and special events.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GalleryGrid items={gallery} />
      </section>
    </PublicShell>
  );
}
