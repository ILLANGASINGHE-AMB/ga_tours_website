"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import type { MomentCollection } from "@/types/cms";
import styles from "./MomentsGallery.module.css";

const SLOTS = [-2, -1, 0, 1, 2] as const;
const ANIM_DURATION = 650;
const ANIM_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const DRAG_THRESHOLD_PX = 8;
const SWIPE_TRIGGER_PX = 44;

type RectSnapshot = {
  item: DOMRect;
  frame: DOMRect;
  slot: number;
};

function MomentsCarousel({
  collections: GALLERY_COLLECTIONS,
  heading,
  subheading,
}: {
  collections: MomentCollection[];
  heading: string;
  subheading: string;
}) {
  const TOTAL = GALLERY_COLLECTIONS.length;
  // Default center index 2 (Weddings) with 2 collections symmetrically on each side
  const [activeIndex, setActiveIndex] = useState(2);

  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const frameRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const runningAnims = useRef<Animation[]>([]);
  const prevSnapshots = useRef<Record<string, RectSnapshot> | null>(null);
  const lastDirection = useRef<1 | -1>(1);

  const pointerStartX = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const maxDragDistance = useRef(0);
  const suppressNextClick = useRef(false);

  const captureSnapshots = useCallback((currentActive: number) => {
    const snapshots: Record<string, RectSnapshot> = {};
    SLOTS.forEach((slot) => {
      const idx = (currentActive + slot + TOTAL) % TOTAL;
      const slug = GALLERY_COLLECTIONS[idx].slug;
      const itemEl = itemRefs.current[slug];
      const frameEl = frameRefs.current[slug];
      if (itemEl && frameEl) {
        snapshots[slug] = {
          item: itemEl.getBoundingClientRect(),
          frame: frameEl.getBoundingClientRect(),
          slot,
        };
      }
    });
    prevSnapshots.current = snapshots;
  }, []);

  const step = useCallback(
    (delta: 1 | -1) => {
      runningAnims.current.forEach((anim) => anim.cancel());
      runningAnims.current = [];
      lastDirection.current = delta;
      captureSnapshots(activeIndex);
      setActiveIndex((prev) => (prev + delta + TOTAL) % TOTAL);
    },
    [activeIndex, captureSnapshots],
  );

  useLayoutEffect(() => {
    const snapshots = prevSnapshots.current;
    if (!snapshots) return;
    prevSnapshots.current = null;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const anims: Animation[] = [];
    const direction = lastDirection.current;

    SLOTS.forEach((slot) => {
      const idx = (activeIndex + slot + TOTAL) % TOTAL;
      const slug = GALLERY_COLLECTIONS[idx].slug;
      const prev = snapshots[slug];
      const itemEl = itemRefs.current[slug];
      const frameEl = frameRefs.current[slug];
      if (!prev || !itemEl || !frameEl) return;

      const nextItem = itemEl.getBoundingClientRect();
      const nextFrame = frameEl.getBoundingClientRect();
      if (nextItem.width === 0 || nextFrame.width === 0) return;

      const wrapped = Math.abs(slot - prev.slot) > 1;

      if (wrapped) {
        // Outer item entering from the far edge: fade + gentle slide without crossing center
        const enterX = direction > 0 ? 28 : -28;
        anims.push(
          itemEl.animate(
            [
              { opacity: 0, transform: `translate3d(${enterX}px, 0, 0)` },
              { opacity: 1, transform: "translate3d(0, 0, 0)" },
            ],
            { duration: ANIM_DURATION, easing: ANIM_EASING },
          ),
        );
        return;
      }

      // Smooth FLIP horizontal glide + natural frame expand/contract with object-fit: cover
      const dx = prev.item.left + prev.item.width / 2 - (nextItem.left + nextItem.width / 2);
      const dy = prev.item.top + prev.item.height / 2 - (nextItem.top + nextItem.height / 2);

      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        anims.push(
          itemEl.animate(
            [
              { transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)` },
              { transform: "translate3d(0, 0, 0)" },
            ],
            { duration: ANIM_DURATION, easing: ANIM_EASING },
          ),
        );
      }

      if (
        Math.abs(prev.frame.width - nextFrame.width) > 0.5 ||
        Math.abs(prev.frame.height - nextFrame.height) > 0.5
      ) {
        anims.push(
          frameEl.animate(
            [
              {
                width: `${prev.frame.width.toFixed(2)}px`,
                height: `${prev.frame.height.toFixed(2)}px`,
              },
              {
                width: `${nextFrame.width.toFixed(2)}px`,
                height: `${nextFrame.height.toFixed(2)}px`,
              },
            ],
            { duration: ANIM_DURATION, easing: ANIM_EASING },
          ),
        );
      }
    });

    runningAnims.current = anims;
  }, [activeIndex]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerStartX.current = event.clientX;
    pointerIdRef.current = event.pointerId;
    maxDragDistance.current = 0;
    suppressNextClick.current = false;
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
    }
  };

  return (
    <section
      className={styles.section}
      aria-labelledby="moments-gallery-title"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <h2 id="moments-gallery-title" className={styles.heading}>
            {heading}
          </h2>
          <p className={styles.subheading}>
            {subheading}
          </p>
        </header>

        <div
          className={styles.filmstrip}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishSwipe}
          onPointerCancel={finishSwipe}
        >
          {SLOTS.map((slot) => {
            const idx = (activeIndex + slot + TOTAL) % TOTAL;
            const collection = GALLERY_COLLECTIONS[idx];
            const isSelected = slot === 0;
            const isOuter = Math.abs(slot) === 2;

            return (
              <Link
                key={collection.slug}
                ref={(node) => {
                  itemRefs.current[collection.slug] = node;
                }}
                href={`/gallery/${collection.slug}`}
                onClick={handleLinkClick}
                draggable={false}
                className={`${styles.item}${isSelected ? ` ${styles.isSelected}` : ""}${isOuter ? ` ${styles.isOuter}` : ""}`}
                aria-label={`Open ${collection.title} gallery collection`}
              >
                <div
                  ref={(node) => {
                    frameRefs.current[collection.slug] = node;
                  }}
                  className={styles.imageFrame}
                >
                  <Image
                    src={collection.coverImage}
                    alt={collection.coverAlt}
                    fill
                    sizes={
                      isSelected
                        ? "(max-width: 600px) 72vw, (max-width: 900px) 48vw, 34vw"
                        : "(max-width: 600px) 28vw, (max-width: 900px) 24vw, 16vw"
                    }
                    className={styles.image}
                    draggable={false}
                  />
                </div>
                <span className={styles.caption}>
                  <span className={styles.captionText}>{collection.title}</span>
                  <span className={styles.captionArrow} aria-hidden="true">
                    ↗
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        <div className={styles.controls} aria-label="Gallery navigation">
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
          <h2 id="moments-gallery-title" className={styles.heading}>{props.heading}</h2>
          <p className={styles.subheading}>{props.subheading}</p>
        </header>
        <div className="mx-auto mt-8 grid max-w-5xl grid-cols-2 gap-4 px-4 sm:grid-cols-3 lg:grid-cols-4">
          {props.collections.map((c) => (
            <Link key={c.slug} href={`/gallery/${c.slug}`} className="group block" aria-label={`Open ${c.title} gallery collection`}>
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl">
                <Image src={c.coverImage} alt={c.coverAlt} fill sizes="(max-width: 640px) 46vw, 24vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
              <span className="mt-2 block text-center text-sm font-semibold">{c.title} <span aria-hidden="true">↗</span></span>
            </Link>
          ))}
        </div>
        <div className={styles.footerLinkWrap}>
          <Link href="/gallery" className={styles.fullGalleryLink}>
            <span>View Full Gallery</span>
            <span className={styles.fullGalleryArrow} aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
