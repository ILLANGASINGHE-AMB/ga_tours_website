"use client";

import { useEffect, useMemo, useState } from "react";
import type { DestinationEntry } from "@/types/cms";

export function getDestinationPhotos(
  entry: Pick<DestinationEntry, "image" | "heroImage" | "galleryImages">,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const candidates = [
    ...(entry.galleryImages || []),
    entry.image,
    entry.heroImage || "",
  ];
  // Put primary cover image first if present
  if (entry.image) {
    seen.add(entry.image);
    out.push(entry.image);
  }
  for (const url of candidates) {
    if (url && !seen.has(url)) {
      seen.add(url);
      out.push(url);
    }
  }
  return out;
}

export function DestinationPhotoGallery({
  destination,
}: {
  destination: Pick<DestinationEntry, "slug" | "name" | "image" | "heroImage" | "galleryImages">;
}) {
  const photos = useMemo(() => getDestinationPhotos(destination), [destination]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setActiveIdx(0);
  }, [destination.slug]);

  const current = photos[activeIdx] || photos[0] || "";

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-3xl border border-border-soft bg-white shadow-sm">
        {current ? (
          <img
            key={current}
            src={current}
            alt={destination.name}
            className="aspect-[4/3] w-full object-cover transition duration-300"
          />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">
            No image uploaded yet
          </div>
        )}
      </div>

      {photos.length > 1 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {photos.map((src, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={`${src}-${idx}`}
                type="button"
                aria-label={`View ${destination.name} photo ${idx + 1}`}
                aria-pressed={active}
                onClick={() => setActiveIdx(idx)}
                className={`overflow-hidden rounded-xl border transition ${
                  active
                    ? "border-accent ring-2 ring-accent/40"
                    : "border-border-soft opacity-80 hover:opacity-100"
                }`}
              >
                <img
                  src={src}
                  alt={`${destination.name} photo ${idx + 1}`}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
