import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { GalleryGrid } from "@/components/GalleryGrid";
import {
  getCollectionPhotos,
  getGalleryCollection,
} from "@/lib/galleryCollections";
import { getPublicData } from "@/lib/store";
import { getSiteContent } from "@/lib/content";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { moments } = await getSiteContent();
  const collection = getGalleryCollection(slug, moments);
  if (!collection) {
    return { title: "Gallery Collection | GA Tours" };
  }
  return {
    title: `${collection.title} | Gallery — GA Tours`,
    description: collection.subtitle,
  };
}

export default async function GalleryCollectionPage({ params }: PageProps) {
  const { slug } = await params;
  const { moments } = await getSiteContent();
  const collection = getGalleryCollection(slug, moments);
  if (!collection) notFound();

  const { gallery } = await getPublicData();
  const photos = getCollectionPhotos(collection, gallery);

  return (
    <PublicShell theme="gallery">
      <section className="ga-sl-hero py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <Link
            href="/gallery"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" />
            Back to Gallery
          </Link>
          <h1 className="mt-5 font-serif text-4xl font-normal sm:text-5xl text-ink">
            {collection.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            {collection.subtitle}
          </p>

          <nav aria-label="Other gallery collections" className="mt-8 flex flex-wrap gap-2">
            {moments.map((item) => {
              const isCurrent = item.slug === collection.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/gallery/${item.slug}`}
                  className={
                    isCurrent
                      ? "rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white"
                      : "rounded-full border border-ink/20 bg-white/60 px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink hover:bg-white"
                  }
                >
                  {item.title}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GalleryGrid items={photos} showFilters={false} />
      </section>
    </PublicShell>
  );
}
