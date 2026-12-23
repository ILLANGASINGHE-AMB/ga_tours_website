import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { GalleryGrid } from "@/components/GalleryGrid";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/gallery");
  return {
    title: seo?.title || "Gallery | GA Tours",
    description: seo?.description,
  };
}

export default function GalleryPage() {
  const { gallery } = getPublicData();

  return (
    <PublicShell>
      <section className="bg-gradient-to-b from-[#f7d9c6] via-[#fbe7da] to-[#fdf0e7] py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Visual Showcase
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl text-ink">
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
