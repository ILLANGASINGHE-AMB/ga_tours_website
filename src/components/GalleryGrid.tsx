"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import type { GalleryCategory, GalleryItem } from "@/types/cms";
import { cn } from "@/lib/utils";
import styles from "./GalleryGrid.module.css";

const CATEGORIES: ("All" | GalleryCategory)[] = [
  "All",
  "Vehicles",
  "Tourism",
  "Weddings",
  "Events",
  "Company",
];

const CLOSE_ANIM_MS = 230;
const SWIPE_X_THRESHOLD = 48;
const SWIPE_DOWN_DISMISS = 92;

export function GalleryGrid({
  items,
  showFilters = true,
}: {
  items: GalleryItem[];
  showFilters?: boolean;
}) {
  const [category, setCategory] = useState<"All" | GalleryCategory>("All");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [slideDir, setSlideDir] = useState<"open" | "next" | "prev">("open");
  const [mounted, setMounted] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const cardMediaRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mediaFrameRef = useRef<HTMLDivElement | null>(null);
  const originRectRef = useRef<DOMRect | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const thumbRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pointerStartRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressBackdropClickRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const visible = useMemo(
    () => items.filter((item) => category === "All" || item.category === category),
    [items, category],
  );

  const activeItem = activeIndex !== null ? visible[activeIndex] ?? null : null;

  const openPhoto = useCallback((index: number, item: GalleryItem) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const cardEl = cardMediaRefs.current[item.id];
    originRectRef.current = cardEl ? cardEl.getBoundingClientRect() : null;
    setClosing(false);
    setSlideDir("open");
    setDragOffset({ x: 0, y: 0 });
    setActiveIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    if (activeIndex === null || closing) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setActiveIndex(null);
      setClosing(false);
      return;
    }

    // Animate lightbox frame smoothly back toward its grid card (if visible) or shrink out
    const frameEl = mediaFrameRef.current;
    const item = visible[activeIndex];
    const targetCard = item ? cardMediaRefs.current[item.id] : null;
    if (frameEl) {
      const fromRect = frameEl.getBoundingClientRect();
      const targetRect = targetCard?.getBoundingClientRect();
      const targetVisible =
        targetRect &&
        targetRect.width > 0 &&
        targetRect.bottom > 0 &&
        targetRect.top < window.innerHeight;

      if (targetVisible && targetRect) {
        const dx = targetRect.left + targetRect.width / 2 - (fromRect.left + fromRect.width / 2);
        const dy = targetRect.top + targetRect.height / 2 - (fromRect.top + fromRect.height / 2);
        const scale = Math.max(0.2, Math.min(1, targetRect.width / Math.max(1, fromRect.width)));
        frameEl.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`, opacity: 0 },
          ],
          { duration: CLOSE_ANIM_MS, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
        );
      } else {
        frameEl.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
            { transform: "translate3d(0, 22px, 0) scale(0.92)", opacity: 0 },
          ],
          { duration: CLOSE_ANIM_MS, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
        );
      }
    }

    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setActiveIndex(null);
      setClosing(false);
      setDragOffset({ x: 0, y: 0 });
    }, CLOSE_ANIM_MS);
  }, [activeIndex, closing, visible]);

  const stepPhoto = useCallback(
    (delta: 1 | -1) => {
      if (visible.length < 2) return;
      originRectRef.current = null;
      setSlideDir(delta > 0 ? "next" : "prev");
      setDragOffset({ x: 0, y: 0 });
      setActiveIndex((prev) => {
        if (prev === null) return null;
        return (prev + delta + visible.length) % visible.length;
      });
    },
    [visible.length],
  );

  const jumpToPhoto = useCallback(
    (targetIdx: number) => {
      if (activeIndex === null || targetIdx === activeIndex) return;
      originRectRef.current = null;
      setSlideDir(targetIdx > activeIndex ? "next" : "prev");
      setDragOffset({ x: 0, y: 0 });
      setActiveIndex(targetIdx);
    },
    [activeIndex],
  );

  // FLIP zoom-in animation launching directly from the clicked gallery card
  useLayoutEffect(() => {
    if (activeIndex === null || slideDir !== "open") return;
    const originRect = originRectRef.current;
    const frameEl = mediaFrameRef.current;
    originRectRef.current = null;
    if (!originRect || !frameEl) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const targetRect = frameEl.getBoundingClientRect();
    if (targetRect.width === 0 || targetRect.height === 0) return;

    const dx = originRect.left + originRect.width / 2 - (targetRect.left + targetRect.width / 2);
    const dy = originRect.top + originRect.height / 2 - (targetRect.top + targetRect.height / 2);
    const scale = Math.max(0.22, Math.min(1, originRect.width / targetRect.width));

    const anim = frameEl.animate(
      [
        {
          transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
          opacity: 0.45,
          borderRadius: "18px",
        },
        {
          transform: "translate3d(0, 0, 0) scale(1)",
          opacity: 1,
          borderRadius: "20px",
        },
      ],
      {
        duration: 440,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    );

    return () => anim.cancel();
  }, [activeIndex, slideDir]);

  // Keep active thumbnail centered in the bottom rail
  useEffect(() => {
    if (!activeItem) return;
    const thumb = thumbRefs.current[activeItem.id];
    const rail = thumb?.parentElement;
    if (!thumb || !rail) return;
    // Scroll only the thumbnail rail. scrollIntoView() would also scroll every parent
    // (even overflow:hidden ones), which shifted the whole viewer after a few photos.
    const left = thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2;
    rail.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [activeItem]);

  // Lock body scroll & wire keyboard navigation while lightbox is open
  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepPhoto(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepPhoto(-1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, closeLightbox, stepPhoto]);

  // Swipe left/right to navigate photos, swipe down to dismiss
  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    suppressBackdropClickRef.current = false;
    setIsDragging(true);
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      suppressBackdropClickRef.current = true;
    }
    setDragOffset({ x: dx * 0.55, y: Math.max(0, dy * 0.65) });
  };

  const handleStagePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    pointerStartRef.current = null;
    setIsDragging(false);

    if (dy > SWIPE_DOWN_DISMISS && Math.abs(dy) > Math.abs(dx) * 1.2) {
      closeLightbox();
      return;
    }
    if (Math.abs(dx) >= SWIPE_X_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      stepPhoto(dx < 0 ? 1 : -1);
      return;
    }
    setDragOffset({ x: 0, y: 0 });
  };

  const handleBackdropClick = () => {
    if (suppressBackdropClickRef.current) {
      suppressBackdropClickRef.current = false;
      return;
    }
    closeLightbox();
  };

  const lightboxPortal =
    mounted && activeItem && activeIndex !== null
      ? createPortal(
          <div
            className={`${styles.lightbox}${closing ? ` ${styles.lightboxClosing}` : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={`Viewing photo: ${activeItem.title}`}
            data-no-reveal
            onClick={handleBackdropClick}
          >
            {/* Dynamic color-matched ambient backlight */}
            <div className={styles.ambientBg} aria-hidden="true">
              <img
                key={`amb-${activeItem.id}`}
                src={activeItem.image}
                alt={`${activeItem.alt || activeItem.title} backdrop`}
                className={styles.ambientImg}
                draggable={false}
              />
            </div>

            {/* Top bar: clear Back to Gallery button, counter + category, Close button */}
            <div className={styles.topBar} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={styles.backBtn}
                onClick={closeLightbox}
                aria-label="Back to gallery"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className={styles.backBtnText}>Back to Gallery</span>
              </button>

              <div className={styles.counterPill} aria-live="polite">
                <span>
                  {String(activeIndex + 1).padStart(2, "0")} / {String(visible.length).padStart(2, "0")}
                </span>
                <span className={styles.counterDivider} aria-hidden="true" />
                <span className={styles.categoryLabel}>{activeItem.category}</span>
              </div>

              <button
                type="button"
                className={styles.closeBtn}
                onClick={closeLightbox}
                aria-label="Close photo viewer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Center photo stage with directional glide, sheen & swipe support */}
            <div
              className={styles.stage}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerEnd}
              onPointerCancel={handleStagePointerEnd}
            >
              {visible.length > 1 && (
                <button
                  type="button"
                  className={`${styles.navArrow} ${styles.navPrev}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    stepPhoto(-1);
                  }}
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              <div
                key={`frame-${activeItem.id}`}
                ref={mediaFrameRef}
                className={`${styles.mediaFrame}${
                  slideDir === "next"
                    ? ` ${styles.slideNext}`
                    : slideDir === "prev"
                      ? ` ${styles.slidePrev}`
                      : ""
                }`}
                style={
                  dragOffset.x !== 0 || dragOffset.y !== 0
                    ? {
                        transform: `translate3d(${dragOffset.x.toFixed(1)}px, ${dragOffset.y.toFixed(1)}px, 0) scale(${Math.max(0.88, 1 - dragOffset.y / 600).toFixed(3)})`,
                        transition: isDragging ? "none" : "transform 260ms cubic-bezier(0.16, 1, 0.3, 1)",
                      }
                    : undefined
                }
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={activeItem.image}
                  alt={activeItem.alt || activeItem.title}
                  className={styles.stageImg}
                  draggable={false}
                />
                <span key={`sheen-${activeItem.id}`} className={styles.sheen} aria-hidden="true" />
              </div>

              {visible.length > 1 && (
                <button
                  type="button"
                  className={`${styles.navArrow} ${styles.navNext}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    stepPhoto(1);
                  }}
                  aria-label="Next photo"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>

            {/* Animated caption + quick-jump thumbnail rail */}
            <div className={styles.bottomBar} onClick={(e) => e.stopPropagation()}>
              <div key={`cap-${activeItem.id}`} className={styles.captionBox}>
                <h3 className={styles.captionTitle}>{activeItem.title}</h3>
                {activeItem.caption && (
                  <p className={styles.captionText}>{activeItem.caption}</p>
                )}
              </div>

              {visible.length > 1 && (
                <div className={styles.thumbRail} role="tablist" aria-label="Gallery thumbnails">
                  {visible.map((thumb, idx) => {
                    const isCurrent = idx === activeIndex;
                    return (
                      <button
                        key={thumb.id}
                        ref={(node) => {
                          thumbRefs.current[thumb.id] = node;
                        }}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        aria-label={`View ${thumb.title}`}
                        onClick={() => jumpToPhoto(idx)}
                        className={`${styles.thumbBtn}${isCurrent ? ` ${styles.thumbBtnActive}` : ""}`}
                      >
                        <img
                          src={thumb.image}
                          alt={thumb.alt || thumb.title}
                          className={styles.thumbImg}
                          draggable={false}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div>
      {showFilters && (
        <div className="mb-8 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setActiveIndex(null);
                setClosing(false);
              }}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition",
                category === cat
                  ? "bg-ink text-white shadow-sm"
                  : "border border-border-soft bg-white text-ink-muted hover:border-ink hover:text-ink",
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div key={category} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openPhoto(idx, item)}
            className={styles.card}
            style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
            aria-label={`View ${item.title} full screen`}
          >
            <div
              ref={(node) => {
                cardMediaRefs.current[item.id] = node;
              }}
              className={styles.cardMedia}
            >
              <img
                src={item.image}
                alt={item.alt || item.title}
                loading={idx < 3 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                className={styles.cardImg}
              />
              <span className={styles.cardOverlay} aria-hidden="true" />
              <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink shadow-xs">
                {item.category}
              </span>
              <span className={styles.viewHint} aria-hidden="true">
                <Expand className="h-3 w-3" />
                View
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

      {lightboxPortal}
    </div>
  );
}
