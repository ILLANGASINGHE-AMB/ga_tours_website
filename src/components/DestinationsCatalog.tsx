"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { ArrowLeft, Compass, MapPin } from "lucide-react";
import type { DestinationEntry } from "@/types/cms";
import { DestinationTripPlanner } from "./DestinationTripPlanner";
import { getDestinationPhotos } from "./DestinationPhotoGallery";
import styles from "./DestinationsCatalog.module.css";

export function DestinationsCatalog({
  destinations,
  whatsappNumber,
}: {
  destinations: DestinationEntry[];
  whatsappNumber: string;
}) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [closing, setClosing] = useState(false);
  const [flying, setFlying] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const panelRef = useRef<HTMLDivElement>(null);
  const mainPhotoRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const originRectRef = useRef<DOMRect | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRef = useRef<HTMLAnchorElement | null>(null);
  const pushedUrlRef = useRef(false);

  const active = selectedSlug
    ? destinations.find((d) => d.slug === selectedSlug) ?? null
    : null;
  const activePhotos = active ? getDestinationPhotos(active) : [];
  const activeMainPhoto = activePhotos[photoIdx] || activePhotos[0] || "";

  const related = active
    ? destinations.filter((d) => d.slug !== active.slug).slice(0, 4)
    : [];

  // Lock page scroll while destination overlay is open
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.scrollTo({ top: 0 });
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);

  // Run flying-photo shared-element transition from clicked card to hero frame (GPU-composited FLIP)
  useEffect(() => {
    if (!active || !originRectRef.current || !flightRef.current || !mainPhotoRef.current) {
      return;
    }
    const targetRect = mainPhotoRef.current.getBoundingClientRect();
    const fromRect = originRectRef.current;
    originRectRef.current = null;

    const flightEl = flightRef.current;
    flightEl.style.top = `${targetRect.top}px`;
    flightEl.style.left = `${targetRect.left}px`;
    flightEl.style.width = `${targetRect.width}px`;
    flightEl.style.height = `${targetRect.height}px`;

    const dx = fromRect.left - targetRect.left;
    const dy = fromRect.top - targetRect.top;
    const sx = targetRect.width > 0 ? fromRect.width / targetRect.width : 1;
    const sy = targetRect.height > 0 ? fromRect.height / targetRect.height : 1;

    const anim = flightEl.animate(
      [
        {
          transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
          borderRadius: "16px",
        },
        {
          transform: "translate3d(0, 0, 0) scale(1, 1)",
          borderRadius: "24px",
        },
      ],
      {
        duration: 640,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      }
    );

    anim.onfinish = () => setFlying(false);
    return () => anim.cancel();
  }, [active, flying]);

  // Handle Escape key and browser Back button
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeOverlay();
    };
    const onPop = () => {
      pushedUrlRef.current = false;
      runClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
    };
  }, [active, closing]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  function openDestination(
    entry: DestinationEntry,
    e: MouseEvent<HTMLAnchorElement>,
    rememberTrigger = true
  ) {
    // Allow new-tab / modified clicks to behave like normal links
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    if (closing) return;

    if (rememberTrigger) triggerRef.current = e.currentTarget;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const photo = entry.heroImage || entry.image;
    if (!prefersReduced && photo) {
      originRectRef.current = e.currentTarget.getBoundingClientRect();
      setFlying(true);
    } else {
      originRectRef.current = null;
      setFlying(false);
    }

    setSelectedSlug(entry.slug);
    setPhotoIdx(0);
    if (!pushedUrlRef.current) {
      window.history.pushState({ destination: entry.slug }, "", `/destinations/${entry.slug}`);
      pushedUrlRef.current = true;
    } else {
      window.history.replaceState({ destination: entry.slug }, "", `/destinations/${entry.slug}`);
    }
  }

  function runClose() {
    if (closing) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    setFlying(false);
    setClosing(true);
    closeTimerRef.current = setTimeout(
      () => {
        setSelectedSlug(null);
        setClosing(false);
        requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
      },
      prefersReduced ? 0 : 360
    );
  }

  function closeOverlay() {
    if (!active || closing) return;
    if (pushedUrlRef.current) {
      pushedUrlRef.current = false;
      window.history.pushState(null, "", "/destinations");
    }
    runClose();
  }

  return (
    <>
      <div className={styles.grid}>
        {destinations.map((entry, idx) => (
          <Link
            key={entry.slug}
            href={`/destinations/${entry.slug}`}
            onClick={(e) => openDestination(entry, e, true)}
            className={`${styles.card} group`}
            style={{ "--i": idx % 8 } as CSSProperties}
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden">
              {entry.image ? (
                <img
                  src={entry.image}
                  alt={entry.name}
                  loading={idx < 4 ? "eager" : "lazy"}
                  decoding="async"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-surface-alt" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink backdrop-blur-sm">
                Explore
              </span>
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <h2 className="font-serif text-xl font-medium leading-tight">
                  {entry.name}
                </h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-white/85">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {entry.area}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {mounted && active && createPortal(
        <>
          <div
            ref={panelRef}
            role="region"
            aria-labelledby="dest-overlay-title"
            className={`${styles.overlay} ${closing ? styles.overlayClosing : ""}`}
          >
            <div className="ga-inner-page min-h-full" data-sl-theme="destinations">
            <section className="ga-sl-hero py-12 text-ink sm:py-16">
              <div key={active.slug} className={`${styles.revealCopy} mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`}>
                <button
                  type="button"
                  onClick={closeOverlay}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-ink/75 transition hover:text-ink"
                >
                  <ArrowLeft className="h-4 w-4" />
                  All Destinations
                </button>
                <h1
                  id="dest-overlay-title"
                  className="mt-4 font-serif text-4xl font-normal text-ink sm:text-5xl"
                >
                  {active.name}
                </h1>
                <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted">
                  <MapPin className="h-4 w-4 text-accent" />
                  {active.area}, Sri Lanka
                </p>
              </div>
            </section>

            <div key={`${active.slug}-body`} className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
              <div className="grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-6 space-y-4">
                  <div
                    ref={mainPhotoRef}
                    className={`${styles.mainPhoto} ${flying ? styles.mainPhotoFlying : ""}`}
                  >
                    {activeMainPhoto ? (
                      <img
                        key={activeMainPhoto}
                        src={activeMainPhoto}
                        alt={active.name}
                        className="aspect-[4/3] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">
                        No image uploaded yet
                      </div>
                    )}
                  </div>
                  {activePhotos.length > 1 && (
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                      {activePhotos.map((src, idx) => (
                        <button
                          key={`${src}-${idx}`}
                          type="button"
                          aria-label={`View ${active.name} photo ${idx + 1}`}
                          aria-pressed={idx === photoIdx}
                          onClick={() => setPhotoIdx(idx)}
                          className={`overflow-hidden rounded-xl border transition ${
                            idx === photoIdx
                              ? "border-accent ring-2 ring-accent/40"
                              : "border-border-soft opacity-80 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={src}
                            alt={`${active.name} photo ${idx + 1}`}
                            className="aspect-[4/3] w-full object-cover"
                            loading="lazy"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className={`${styles.revealCopy} flex flex-col justify-between gap-8 lg:col-span-6`}>
                  <div className="space-y-6">
                    <div>
                      <h2 className="font-serif text-2xl font-semibold text-ink">
                        About the Destination
                      </h2>
                      <p className="mt-3 text-base leading-relaxed text-ink-muted">
                        {active.description}
                      </p>
                    </div>

                    {active.highlights.length > 0 && (
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
                          Travel Highlights
                        </h3>
                        <div className="mt-3 grid gap-3 sm:grid-cols-3">
                          {active.highlights.map((highlight) => (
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

                    {active.nearby.length > 0 && (
                      <div className="rounded-2xl border border-border-soft bg-white p-5">
                        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">
                          Nearby Attractions
                        </h3>
                        <p className="mt-1.5 text-sm font-medium text-ink">
                          {active.nearby.join(" / ")}
                        </p>
                      </div>
                    )}
                  </div>

                  <DestinationTripPlanner
                    destination={active}
                    whatsappNumber={whatsappNumber}
                  />
                </div>
              </div>

              {related.length > 0 && (
                <div className={`${styles.revealStagger} mt-20`}>
                  <h2 className="font-serif text-3xl font-semibold text-ink">
                    More Destinations
                  </h2>
                  <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {related.map((item) => (
                      <Link
                        key={item.slug}
                        href={`/destinations/${item.slug}`}
                        onClick={(e) => openDestination(item, e, false)}
                        className="group relative overflow-hidden rounded-2xl border border-border-soft bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                      >
                        <div className="relative aspect-[4/5] w-full overflow-hidden">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              loading="lazy"
                              decoding="async"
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
              )}
            </div>
            </div>
          </div>

          {flying && (active.heroImage || active.image) && (
            <div ref={flightRef} className={styles.flight} aria-hidden="true">
              <img src={active.heroImage || active.image} alt={active.name} />
            </div>
          )}
        </>,
        document.body
      )}
    </>
  );
}
