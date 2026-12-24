"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import type { MomentCollection } from "@/types/cms";
import styles from "./MomentsGallery.module.css";

const SLOTS = [-2, -1, 0, 1, 2] as const;
const AUTOPLAY_MS = 4200;
const ANIM_DURATION = 780;
const ANIM_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const DRAG_THRESHOLD_PX = 8;
const SWIPE_TRIGGER_PX = 44;

type RectSnapshot = {
  centerX: number;
  centerY: number;
  frameWidth: number;
  frameHeight: number;
  slot: number;
};

function getSlotTilt(slot: number): number {
  if (slot === -2) return 10;
  if (slot === -1) return 4.5;
  if (slot === 1) return -4.5;
  if (slot === 2) return -10;
  return 0;
}

function MomentsCarousel({
  collections,
  heading,
  subheading,
}: {
  collections: MomentCollection[];
  heading: string;
  subheading: string;
}) {
  const total = collections.length;
  // Default center index 2 (Weddings) with 2 collections symmetrically on each side
  const [activeIndex, setActiveIndex] = useState(() => Math.min(2, total - 1));
  const [transitionCycle, setTransitionCycle] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [inView, setInView] = useState(false);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const frameRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const runningAnims = useRef<Animation[]>([]);
  const prevSnapshots = useRef<Record<string, RectSnapshot> | null>(null);
  const lastDirection = useRef<1 | -1>(1);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  // Synchronized autoplay countdown state (stays locked to the CSS progress bar)
  const remainingMsRef = useRef(AUTOPLAY_MS);
  const timerStartRef = useRef<number | null>(null);

  const pointerStartX = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const maxDragDistance = useRef(0);
  const suppressNextClick = useRef(false);

  const isPaused = userPaused || hoverPaused || focusPaused || dragging || !inView || tabHidden || reducedMotion;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setTabHidden(document.hidden);
    setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      setHasEnteredView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setInView(visible);
        if (visible) setHasEnteredView(true);
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const captureSnapshots = useCallback(
    (currentActive: number) => {
      const snapshots: Record<string, RectSnapshot> = {};
      SLOTS.forEach((slot) => {
        const idx = (currentActive + slot + total) % total;
        const slug = collections[idx].slug;
        const itemEl = itemRefs.current[slug];
        const frameEl = frameRefs.current[slug];
        if (itemEl && frameEl) {
          const itemRect = itemEl.getBoundingClientRect();
          snapshots[slug] = {
            centerX: itemRect.left + itemRect.width / 2,
            centerY: itemRect.top + itemRect.height / 2,
            frameWidth: frameEl.offsetWidth,
            frameHeight: frameEl.offsetHeight,
            slot,
          };
        }
      });
      prevSnapshots.current = snapshots;
    },
    [collections, total],
  );

  const transitionToIndex = useCallback(
    (targetIndex: number, direction: 1 | -1) => {
      const normalized = ((targetIndex % total) + total) % total;
      if (normalized === activeIndexRef.current) return;

      runningAnims.current.forEach((anim) => anim.cancel());
      runningAnims.current = [];
      lastDirection.current = direction;
      captureSnapshots(activeIndexRef.current);
      remainingMsRef.current = AUTOPLAY_MS;
      timerStartRef.current = null;
      setActiveIndex(normalized);
      setTransitionCycle((c) => c + 1);
    },
    [captureSnapshots, total],
  );

  const step = useCallback(
    (delta: 1 | -1) => {
      transitionToIndex(activeIndexRef.current + delta, delta);
    },
    [transitionToIndex],
  );

  const jumpTo = useCallback(
    (targetIndex: number) => {
      const current = activeIndexRef.current;
      if (targetIndex === current) return;
      const forwardDist = (targetIndex - current + total) % total;
      const backwardDist = (current - targetIndex + total) % total;
      const direction: 1 | -1 = forwardDist <= backwardDist ? 1 : -1;
      transitionToIndex(targetIndex, direction);
    },
    [total, transitionToIndex],
  );

  // Auto-switch timer synchronized with hover/focus/visibility/inView pause state
  useEffect(() => {
    if (isPaused) {
      if (timerStartRef.current !== null) {
        const elapsed = performance.now() - timerStartRef.current;
        remainingMsRef.current = Math.max(240, remainingMsRef.current - elapsed);
        timerStartRef.current = null;
      }
      return;
    }

    timerStartRef.current = performance.now();
    const delay = remainingMsRef.current;

    const timeoutId = window.setTimeout(() => {
      timerStartRef.current = null;
      remainingMsRef.current = AUTOPLAY_MS;
      step(1);
    }, delay);

    return () => {
      window.clearTimeout(timeoutId);
      if (timerStartRef.current !== null) {
        const elapsed = performance.now() - timerStartRef.current;
        remainingMsRef.current = Math.max(240, remainingMsRef.current - elapsed);
        timerStartRef.current = null;
      }
    };
  }, [activeIndex, isPaused, step]);

  // Choreographed FLIP + 3D perspective arc + staggered ripple transition
  useLayoutEffect(() => {
    const snapshots = prevSnapshots.current;
    if (!snapshots) return;
    prevSnapshots.current = null;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const anims: Animation[] = [];
    const direction = lastDirection.current;
    const compactViewport = window.matchMedia("(max-width: 600px)").matches;

    SLOTS.forEach((slot) => {
      const idx = (activeIndex + slot + total) % total;
      const slug = collections[idx].slug;
      const prev = snapshots[slug];
      const itemEl = itemRefs.current[slug];
      const frameEl = frameRefs.current[slug];
      if (!itemEl || !frameEl) return;

      const nextItemRect = itemEl.getBoundingClientRect();
      const nextFrameWidth = frameEl.offsetWidth;
      const nextFrameHeight = frameEl.offsetHeight;
      if (nextItemRect.width === 0 || nextFrameWidth === 0) return;

      // Subtle directional ripple so leading cards pull smoothly ahead without bunching
      const waveIndex = direction > 0 ? slot + 2 : 2 - slot;
      const staggerDelay = Math.max(0, waveIndex) * 22;

      const wrapped = !prev || Math.abs(slot - prev.slot) > 1;
      const targetTilt = compactViewport ? 0 : getSlotTilt(slot);

      if (wrapped) {
        // Card gliding in from the far wing with a crisp 3D depth & blur-to-sharp reveal
        const enterX = direction > 0 ? 54 : -54;
        const enterTilt = compactViewport ? 0 : direction > 0 ? -18 : 18;
        anims.push(
          itemEl.animate(
            [
              {
                opacity: 0,
                transform: `translate3d(${enterX}px, 12px, -70px) scale(0.84) rotateY(${enterTilt}deg)`,
                filter: "blur(6px) brightness(0.9)",
              },
              {
                opacity: 1,
                transform: `translate3d(0, 0, 0) scale(1) rotateY(${targetTilt}deg)`,
                filter: "blur(0px) brightness(1)",
              },
            ],
            {
              duration: ANIM_DURATION + 80,
              delay: staggerDelay,
              easing: ANIM_EASING,
              fill: "backwards",
            },
          ),
        );
        return;
      }

      const nextCenterX = nextItemRect.left + nextItemRect.width / 2;
      const nextCenterY = nextItemRect.top + nextItemRect.height / 2;
      const dx = prev.centerX - nextCenterX;
      const dy = prev.centerY - nextCenterY;
      const fromTilt = compactViewport ? 0 : getSlotTilt(prev.slot);

      if (slot === 0) {
        // Center hero spotlight arrival: arcs forward in 3D space with a gentle lift & elastic settle
        anims.push(
          itemEl.animate(
            [
              {
                transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, -36px) rotateY(${fromTilt}deg) scale(0.94)`,
                filter: "brightness(0.92)",
              },
              {
                offset: 0.56,
                transform: `translate3d(${(dx * 0.14).toFixed(2)}px, ${(dy * 0.14 - 12).toFixed(2)}px, 28px) rotateY(${(fromTilt * 0.12).toFixed(2)}deg) scale(1.028)`,
                filter: "brightness(1.05)",
              },
              {
                transform: "translate3d(0, 0, 0) rotateY(0deg) scale(1)",
                filter: "brightness(1)",
              },
            ],
            {
              duration: ANIM_DURATION + 60,
              delay: staggerDelay,
              easing: ANIM_EASING,
              fill: "backwards",
            },
          ),
        );
      } else if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || fromTilt !== targetTilt) {
        // Side cards glide along a subtle curved trajectory with smooth 3D rotation
        const midY = prev.slot === 0 ? 8 : -4;
        anims.push(
          itemEl.animate(
            [
              {
                transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) rotateY(${fromTilt}deg)`,
              },
              {
                offset: 0.5,
                transform: `translate3d(${(dx * 0.35).toFixed(2)}px, ${(dy * 0.35 + midY).toFixed(2)}px, 0) rotateY(${((fromTilt + targetTilt) / 2).toFixed(2)}deg)`,
              },
              {
                transform: `translate3d(0, 0, 0) rotateY(${targetTilt}deg)`,
              },
            ],
            {
              duration: ANIM_DURATION,
              delay: staggerDelay,
              easing: ANIM_EASING,
              fill: "backwards",
            },
          ),
        );
      }

      if (
        Math.abs(prev.frameWidth - nextFrameWidth) > 0.5 ||
        Math.abs(prev.frameHeight - nextFrameHeight) > 0.5
      ) {
        anims.push(
          frameEl.animate(
            [
              {
                width: `${prev.frameWidth.toFixed(2)}px`,
                height: `${prev.frameHeight.toFixed(2)}px`,
              },
              {
                width: `${nextFrameWidth.toFixed(2)}px`,
                height: `${nextFrameHeight.toFixed(2)}px`,
              },
            ],
            {
              duration: slot === 0 ? ANIM_DURATION + 40 : ANIM_DURATION,
              delay: staggerDelay,
              easing: ANIM_EASING,
              fill: "backwards",
            },
          ),
        );
      }
    });

    runningAnims.current = anims;
  }, [activeIndex, collections, total]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerStartX.current = event.clientX;
    pointerIdRef.current = event.pointerId;
    maxDragDistance.current = 0;
    suppressNextClick.current = false;
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null || pointerIdRef.current !== event.pointerId) return;
    const dx = Math.abs(event.clientX - pointerStartX.current);
    maxDragDistance.current = Math.max(maxDragDistance.current, dx);
    if (maxDragDistance.current > DRAG_THRESHOLD_PX) {
      suppressNextClick.current = true;
    }
  };

  const finishSwipe = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null || pointerIdRef.current !== event.pointerId) return;
    const dx = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    pointerIdRef.current = null;
    setDragging(false);

    if (Math.abs(dx) >= SWIPE_TRIGGER_PX) {
      step(dx < 0 ? 1 : -1);
    }
  };

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (suppressNextClick.current) {
      event.preventDefault();
      suppressNextClick.current = false;
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === " " && event.target === sectionRef.current) {
      event.preventDefault();
      setUserPaused((p) => !p);
    }
  };

  const handleFocusCapture = (event: FocusEvent<HTMLElement>) => {
    if (event.target instanceof HTMLElement && event.target.matches(":focus-visible")) {
      setFocusPaused(true);
    }
  };

  const handleBlurCapture = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusPaused(false);
    }
  };

  const activeCollection = collections[activeIndex];

  return (
    <section
      ref={sectionRef}
      className={`${styles.section}${isPaused ? ` ${styles.isPaused}` : ""}`}
      aria-labelledby="moments-gallery-title"
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      style={{ ["--moments-duration" as string]: `${AUTOPLAY_MS}ms` }}
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <h2 id="moments-gallery-title" className={styles.heading}>
            {heading}
          </h2>
          <p className={styles.subheading}>{subheading}</p>
        </header>

        <div
          className={styles.stage}
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
        >
          {/* Dynamic color-matched ambient backlight that morphs with the active photo */}
          <div className={styles.ambientHalo} aria-hidden="true">
            {collections.map((collection, idx) => (
              <div
                key={collection.slug}
                className={`${styles.ambientLayer}${idx === activeIndex ? ` ${styles.ambientLayerActive}` : ""}`}
              >
                <Image
                  src={collection.coverImage}
                  alt={`${collection.title} ambient backdrop`}
                  fill
                  sizes="420px"
                  className={styles.ambientImage}
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>

          <div
            className={styles.filmstrip}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishSwipe}
            onPointerCancel={finishSwipe}
          >
            {SLOTS.map((slot) => {
              const idx = (activeIndex + slot + total) % total;
              const collection = collections[idx];
              const isSelected = slot === 0;
              const isOuter = Math.abs(slot) === 2;
              const slotClass =
                slot === -2
                  ? styles.slotFarLeft
                  : slot === -1
                    ? styles.slotNearLeft
                    : slot === 1
                      ? styles.slotNearRight
                      : slot === 2
                        ? styles.slotFarRight
                        : "";

              return (
                <Link
                  key={collection.slug}
                  ref={(node) => {
                    itemRefs.current[collection.slug] = node;
                  }}
                  href={`/gallery/${collection.slug}`}
                  onClick={handleLinkClick}
                  draggable={false}
                  className={`${styles.item} ${slotClass}${isSelected ? ` ${styles.isSelected}` : ""}${isOuter ? ` ${styles.isOuter}` : ""}`}
                  aria-label={`Open ${collection.title} gallery collection`}
                  aria-current={isSelected ? "true" : undefined}
                >
                  <div
                    ref={(node) => {
                      frameRefs.current[collection.slug] = node;
                    }}
                    className={styles.imageFrame}
                  >
                    <Image
                      src={collection.coverImage}
                      alt={collection.coverAlt || collection.title}
                      fill
                      sizes={
                        isSelected
                          ? "(max-width: 600px) 72vw, (max-width: 900px) 48vw, 34vw"
                          : "(max-width: 600px) 28vw, (max-width: 900px) 24vw, 16vw"
                      }
                      className={`${styles.image}${isSelected ? ` ${styles.imageActive}` : ""}`}
                      draggable={false}
                    />
                    {isSelected && (
                      <>
                        {hasEnteredView && (
                          <span
                            key={`sheen-${activeIndex}-${transitionCycle}`}
                            className={styles.lightSheen}
                            aria-hidden="true"
                          />
                        )}
                        <span className={styles.frameProgressTrack} aria-hidden="true">
                          <span
                            key={`progress-${activeIndex}-${transitionCycle}`}
                            className={styles.frameProgressFill}
                          />
                        </span>
                      </>
                    )}
                  </div>
                  <span
                    key={isSelected ? `cap-${activeIndex}-${transitionCycle}` : collection.slug}
                    className={`${styles.caption}${isSelected ? ` ${styles.captionActive}` : ""}`}
                  >
                    <span className={styles.captionText}>{collection.title}</span>
                    <span className={styles.captionArrow} aria-hidden="true">
                      ↗
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Interactive animated progress indicators + pause/resume control */}
        <div
          className={styles.progressRow}
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
        >
          <div className={styles.dots} role="tablist" aria-label="Choose gallery collection">
            {collections.map((collection, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={collection.slug}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show ${collection.title}`}
                  onClick={() => jumpTo(idx)}
                  className={`${styles.dot}${active ? ` ${styles.dotActive}` : ""}`}
                >
                  {active && (
                    <span
                      key={`dot-fill-${activeIndex}-${transitionCycle}`}
                      className={styles.dotFill}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={styles.playPauseBtn}
            onClick={() => setUserPaused((p) => !p)}
            aria-label={userPaused ? "Resume automatic photo switching" : "Pause automatic photo switching"}
            aria-pressed={userPaused}
            title={userPaused ? "Play" : "Pause"}
          >
            {userPaused ? (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3.4L12.6 8 5 12.6V3.4z" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <rect x="4" y="3.2" width="2.6" height="9.6" rx="1" fill="currentColor" />
                <rect x="9.4" y="3.2" width="2.6" height="9.6" rx="1" fill="currentColor" />
              </svg>
            )}
          </button>
        </div>

        <div
          className={styles.controls}
          aria-label="Gallery navigation"
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
        >
          <div className={styles.navBar}>
            <button
              type="button"
              className={`${styles.navBtn} ${styles.navPrev}`}
              onClick={() => step(-1)}
              aria-label="Previous gallery collection"
            >
              <svg viewBox="0 0 48 16" aria-hidden="true">
                <path
                  d="M46 8H3M10 2L3 8l7 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <span className={styles.navDivider} aria-hidden="true" />
            <button
              type="button"
              className={`${styles.navBtn} ${styles.navNext}`}
              onClick={() => step(1)}
              aria-label="Next gallery collection"
            >
              <svg viewBox="0 0 48 16" aria-hidden="true">
                <path
                  d="M2 8h43M38 2l7 6-7 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <span className={styles.srOnly} aria-live="polite" aria-atomic="true">
          {activeCollection ? `Featured collection: ${activeCollection.title}` : ""}
        </span>

        <div className={styles.footerLinkWrap}>
          <Link href="/gallery" className={styles.fullGalleryLink}>
            <span>View Full Gallery</span>
            <span className={styles.fullGalleryArrow} aria-hidden="true">
              ↗
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function MomentsGallery(props: {
  collections: MomentCollection[];
  heading: string;
  subheading: string;
}) {
  if (props.collections.length >= 5) return <MomentsCarousel {...props} />;
  // Fewer than five collections: the carousel needs five, so show a simple grid.
  return (
    <section className={styles.section} aria-labelledby="moments-gallery-title">
      <div className={styles.inner}>
        <header className={styles.header}>
          <h2 id="moments-gallery-title" className={styles.heading}>
            {props.heading}
          </h2>
          <p className={styles.subheading}>{props.subheading}</p>
        </header>
        <div className="mx-auto mt-8 grid max-w-5xl grid-cols-2 gap-4 px-4 sm:grid-cols-3 lg:grid-cols-4">
          {props.collections.map((c) => (
            <Link
              key={c.slug}
              href={`/gallery/${c.slug}`}
              className="group block"
              aria-label={`Open ${c.title} gallery collection`}
            >
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl">
                <Image
                  src={c.coverImage}
                  alt={c.coverAlt || c.title}
                  fill
                  sizes="(max-width: 640px) 46vw, 24vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <span className="mt-2 block text-center text-sm font-semibold">
                {c.title} <span aria-hidden="true">↗</span>
              </span>
            </Link>
          ))}
        </div>
        <div className={styles.footerLinkWrap}>
          <Link href="/gallery" className={styles.fullGalleryLink}>
            <span>View Full Gallery</span>
            <span className={styles.fullGalleryArrow} aria-hidden="true">
              ↗
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
