"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { GalleryCategory, GalleryItem } from "@/types/cms";
import { cn } from "@/lib/utils";

const CATEGORIES: ("All" | GalleryCategory)[] = [
  "All",
  "Vehicles",
  "Tourism",
  "Weddings",
  "Events",
  "Company",
];

export function GalleryGrid({
  items,
  showFilters = true,
}: {
  items: GalleryItem[];
  showFilters?: boolean;
}) {
  const [category, setCategory] = useState<"All" | GalleryCategory>("All");
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);

  useEffect(() => {
    if (!activeItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeItem]);

  const visible = items.filter(
    (item) => category === "All" || item.category === category
  );

  return (
    <div>
      {showFilters && (
        <div className="mb-8 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition",
                category === cat
                  ? "bg-ink text-white"
                  : "border border-border-soft bg-white text-ink-muted hover:border-ink hover:text-ink"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveItem(item)}
            className="group overflow-hidden rounded-2xl border border-border-soft bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-surface-alt">
              <img
                src={item.image}
                alt={item.alt || item.title}
                loading={idx < 3 ? "eager" : "lazy"}
                decoding="async"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink">
                {item.category}
              </span>
            </div>
            <div className="p-4">
              <h3 className="font-serif text-lg font-semibold text-ink">
                {item.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted line-clamp-2">
                {item.caption}
              </p>
            </div>
          </button>
        ))}
      </div>

      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-4 backdrop-blur-sm"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="relative max-w-4xl w-full overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveItem(null)}
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-ink/80 text-white hover:bg-ink"
              aria-label="Close lightbox"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={activeItem.image}
              alt={activeItem.alt || activeItem.title}
              className="max-h-[70vh] w-full object-cover"
            />
            <div className="p-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-accent-dark">
                {activeItem.category}
              </span>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-ink">
                {activeItem.title}
              </h3>
              <p className="mt-1.5 text-sm text-ink-muted">{activeItem.caption}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
