"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { ArrowLeft, ArrowRight, Compass, MapPin, X } from "lucide-react";
import type { DestinationEntry } from "@/types/cms";
import styles from "./DestinationsCatalog.module.css";

export function DestinationsCatalog({
  destinations,
}: {
  destinations: DestinationEntry[];
}) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [flying, setFlying] = useState(false);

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

  // Run flying-photo shared-element transition from clicked card to hero frame
  useEffect(() => {
    if (!active || !originRectRef.current || !flightRef.current || !mainPhotoRef.current) {
      return;
    }
    const targetRect = mainPhotoRef.current.getBoundingClientRect();
    const fromRect = originRectRef.current;
    originRectRef.current = null;

    const anim = flightRef.current.animate(
      [
        {
          top: `${fromRect.top}px`,
          left: `${fromRect.left}px`,
          width: `${fromRect.width}px`,
          height: `${fromRect.height}px`,
          borderRadius: "16px",
        },
        {
          top: `${targetRect.top}px`,
          left: `${targetRect.left}px`,
          width: `${targetRect.width}px`,
          height: `${targetRect.height}px`,
          borderRadius: "24px",
        },
      ],
      {
        duration: 680,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      }
    );

    anim.onfinish = () => setFlying(false);
    return () => anim.cancel();
  }, [active, flying]);

  // Handle Escape key and browser Back button
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && active) closeOverlay();
    };
    const onPop = () => {
      if (active) {
        pushedUrlRef.current = false;
        runClose();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
    };
  });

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

      {active && (
        <>
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dest-overlay-title"
            className={`${styles.overlay} ${closing ? styles.overlayClosing : ""}`}
          >
            <div className={styles.topBar}>
              <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
                <button
                  type="button"
                  onClick={closeOverlay}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-ink"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Destinations
                </button>
                <button
                  type="button"
                  onClick={closeOverlay}
                  aria-label="Close destination details"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-white text-ink transition hover:border-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div key={active.slug} className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
              <div className={styles.revealCopy}>
                <h2
                  id="dest-overlay-title"
                  className="font-serif text-3xl font-normal text-ink sm:text-5xl"
                >
                  {active.name}
                </h2>
                <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted">
                  <MapPin className="h-4 w-4 text-accent" />
                  {active.area}, Sri Lanka
                </p>
              </div>

              <div className="mt-8 grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <div
                    ref={mainPhotoRef}
                    className={`${styles.mainPhoto} ${flying ? styles.mainPhotoFlying : ""}`}
                  >
                    {active.heroImage || active.image ? (
                      <img
                        src={active.heroImage || active.image}
                        alt={active.name}
                        className="aspect-[4/3] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">
                        No image uploaded yet
                      </div>
                    )}
                  </div>
                </div>

                <div className={`${styles.revealCopy} flex flex-col justify-between gap-8 lg:col-span-6`}>
                  <div className="space-y-6">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-ink">
                        About the Destination
                      </h3>
                      <p className="mt-3 text-base leading-relaxed text-ink-muted">
                        {active.description}
                      </p>
                    </div>

                    {active.highlights.length > 0 && (
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
                          Travel Highlights
                        </h4>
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
                        <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-ink-muted">
                          Nearby Attractions
                        </h4>
                        <p className="mt-1.5 text-sm font-medium text-ink">
                          {active.nearby.join(" / ")}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/contact"
                      className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-forest"
                    >
                      Plan This Trip
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/contact"
                      className="inline-flex items-center gap-2 rounded-full border border-ink/20 bg-white px-7 py-3.5 text-sm font-semibold text-ink transition hover:border-ink/40"
                    >
                      Ask a Question
                    </Link>
                  </div>
                </div>
              </div>

              {related.length > 0 && (
                <div className={`${styles.revealStagger} mt-16`}>
                  <h3 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    More Destinations
                  </h3>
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
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="h-full w-full bg-surface-alt" />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                            <h4 className="font-serif text-lg font-medium leading-tight">
                              {item.name}
                            </h4>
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

          {flying && (active.heroImage || active.image) && (
            <div ref={flightRef} className={styles.flight} aria-hidden="true">
              <img src={active.heroImage || active.image} alt={active.name} />
            </div>
          )}
        </>
      )}
    </>
  );
}
