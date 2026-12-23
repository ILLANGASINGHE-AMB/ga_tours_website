import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { GalleryGrid } from "@/components/GalleryGrid";
import {
  GALLERY_COLLECTIONS,
  getCollectionPhotos,
  getGalleryCollection,
} from "@/lib/galleryCollections";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const collection = getGalleryCollection(slug);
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
  const collection = getGalleryCollection(slug);
  if (!collection) notFound();

  const { gallery } = getPublicData();
  const photos = getCollectionPhotos(collection, gallery);

  return (
    <PublicShell>
      <section className="bg-ink py-16 text-white animate-fade-up">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link
            href="/gallery"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/75 transition hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            Back to Gallery
          </Link>
          <h1 className="mt-5 font-serif text-4xl font-semibold sm:text-5xl">
            {collection.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-white/75">
            {collection.subtitle}
          </p>

          <nav aria-label="Other gallery collections" className="mt-8 flex flex-wrap gap-2">
            {GALLERY_COLLECTIONS.map((item) => {
              const isCurrent = item.slug === collection.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/gallery/${item.slug}`}
                  className={
                    isCurrent
                      ? "rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink"
                      : "rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-white hover:text-white"
                  }
                >
                  {item.title}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 animate-fade-up">
        <GalleryGrid items={photos} showFilters={false} />
      </section>
    </PublicShell>
  );
}
