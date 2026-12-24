"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { FreightContent, ServiceContent } from "@/types/cms";
import { useSiteImage } from "@/components/SiteImagesProvider";
import styles from "./freight.module.css";


const CLIMB = 0.62;

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
  };
};

type RecorderWindow = Window & {
  __recTime?: (video: HTMLVideoElement, seconds: number) => number | null;
};

export default function FreightScroll({
  content,
  services = [],
}: {
  content: FreightContent;
  services?: ServiceContent[];
}) {
  const img = useSiteImage();
  const POSTER_SRC = img("trainPoster");
  const VIDEO_HD = img("trainVideoHd");
  const VIDEO_SD = img("trainVideoSd");
  const VIDEO_MOBILE = img("trainVideoMobile");

  const trackRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cloudVeilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const content = contentRef.current;
    const clip = videoRef.current;
    if (!track || !content || !clip) return;

    const isRec = /[?&]rec=1/.test(window.location.search);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const portrait = window.matchMedia("(max-width: 609px), (max-aspect-ratio: 1/1)");
    const narrow = window.matchMedia("(max-width: 900px)");
    const saveData = Boolean((navigator as NavigatorWithConnection).connection?.saveData);

    const pickSource = () => {
      if (portrait.matches && !saveData) return VIDEO_MOBILE;
      if (narrow.matches || saveData) return VIDEO_SD;
      return VIDEO_HD;
    };

    let videoLoaded = false;
    const ensureVideoLoaded = () => {
      if (videoLoaded) return;
      videoLoaded = true;
      const nextSrc = pickSource();
      if (!clip.currentSrc.endsWith(nextSrc)) {
        clip.src = nextSrc;
        clip.load();
      }
    };

    let end = 1;
    let knee = 0.8;
    let stableWidth = window.innerWidth;
    let stableVh = window.innerHeight || 800;

    const measure = () => {
      const last = content.lastElementChild as HTMLElement | null;
      if (!last) return;
      const bottom = last.offsetTop + last.offsetHeight;
      end = Math.max(stableVh, bottom + stableVh * 0.25);
      knee = Math.min(0.95, Math.max(0.05, bottom / end));
      const nextHeight = `${Math.round(end + stableVh * 0.35)}px`;
      if (track.style.height !== nextHeight) {
        track.style.height = nextHeight;
      }
    };

    const handleResize = () => {
      // Ignore height-only resizes (mobile virtual keyboard / address bar) so sections below never jump
      if (Math.abs(window.innerWidth - stableWidth) <= 1) return;
      stableWidth = window.innerWidth;
      stableVh = window.innerHeight || 800;
      measure();
    };

    const toClip = (p: number) =>
      p < knee ? (p / knee) * CLIMB : CLIMB + ((p - knee) / (1 - knee)) * (1 - CLIMB);

    const progress = () => {
      const scrolled = -track.getBoundingClientRect().top;
      return Math.min(1, Math.max(0, scrolled / end));
    };

    const span = () => {
      const duration = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration : 10.0;
      return Math.max(0, duration - 1 / 48);
    };

    measure();

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(content);
    window.addEventListener("resize", handleResize);
    if (document.fonts) {
      document.fonts.ready.then(measure);
    }

    let want = 0;
    let cur = 0;
    let rafId = 0;
    let isNearViewport = false;

    const seek = (targetTime: number) => {
      if (clip.readyState < HTMLMediaElement.HAVE_METADATA || clip.seeking) return;
      if (Math.abs(clip.currentTime - targetTime) > 1 / 60) {
        try {
          clip.currentTime = targetTime;
        } catch {
          // Ignore transient InvalidStateError while media is initializing
        }
      }
    };

    const scheduleTick = () => {
      if (!isRec && isNearViewport && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      rafId = 0;
      if (!isNearViewport) return;
      want = toClip(progress()) * span();
      if (reducedMotion.matches) {
        cur = want;
        seek(cur);
        return;
      }
      cur += (want - cur) * 0.22;
      if (Math.abs(want - cur) < 1 / 240) {
        cur = want;
        seek(cur);
        return;
      }
      seek(cur);
      rafId = requestAnimationFrame(tick);
    };

    const onMediaReady = () => {
      want = toClip(progress()) * span();
      cur = want;
      seek(cur);
    };

    const onSeeked = () => {
      seek(cur);
    };

    clip.addEventListener("loadedmetadata", onMediaReady);
    clip.addEventListener("loadeddata", onMediaReady);
    if (!isRec) {
      clip.addEventListener("seeked", onSeeked);
    }

    // Defer loading the 2.5–8.9 MB aerial video until the visitor approaches this section,
    // and pause off-screen cloud blur animations to keep hero scrolling 60fps.
    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          ensureVideoLoaded();
          loadObserver.disconnect();
        }
      },
      { rootMargin: "900px 0px" }
    );
    loadObserver.observe(track);

    const activeObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        isNearViewport = visible;
        cloudVeilRef.current?.classList.toggle(styles.cloudPaused, !visible);
        if (visible) {
          ensureVideoLoaded();
          scheduleTick();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: "250px 0px" }
    );
    activeObserver.observe(track);

    let recDriver: HTMLElement | null = null;
    let recAnimation: Animation | null = null;

    if (isRec) {
      ensureVideoLoaded();
      recDriver = document.createElement("i");
      recDriver.style.cssText = "position:fixed;left:-9px;top:-9px;width:1px;height:1px";
      document.body.appendChild(recDriver);
      const over = 1 + (window.innerHeight * 0.9) / end;
      recAnimation = recDriver.animate(
        [
          { transform: "translateX(0px)", offset: 0 },
          { transform: "translateX(0px)", offset: 0.03, easing: "cubic-bezier(.45,.05,.55,.95)" },
          { transform: `translateX(${over * 1000}px)`, offset: 0.94 },
          { transform: `translateX(${over * 1000}px)`, offset: 1 },
        ],
        { duration: 6500, fill: "both" },
      );

      const recWin = window as RecorderWindow;
      recWin.__recTime = (videoEl) => {
        if (videoEl !== clip || !recDriver) return null;
        const p = new DOMMatrixReadOnly(getComputedStyle(recDriver).transform).m41 / 1000;
        const trackTop = track.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: trackTop + p * end, behavior: "instant" });
        return toClip(Math.min(1, p)) * span();
      };
    } else {
      window.addEventListener("scroll", scheduleTick, { passive: true });
    }

    return () => {
      cancelAnimationFrame(rafId);
      loadObserver.disconnect();
      activeObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", scheduleTick);
      clip.removeEventListener("loadedmetadata", onMediaReady);
      clip.removeEventListener("loadeddata", onMediaReady);
      clip.removeEventListener("seeked", onSeeked);
      if (recAnimation) recAnimation.cancel();
      if (recDriver) recDriver.remove();
      if (isRec) {
        delete (window as RecorderWindow).__recTime;
      }
    };
  }, [VIDEO_HD, VIDEO_SD, VIDEO_MOBILE]);

  return (
    <div className={styles.root}>
      <div className={styles.track} ref={trackRef}>
        <div className={styles.scene}>
          <video
            ref={videoRef}
            muted
            playsInline
            preload="none"
            poster={POSTER_SRC}
            aria-label="Aerial view of a train winding through misty Sri Lankan mountain forests seen through clouds"
          />
          <div ref={cloudVeilRef} className={`${styles.cloudVeil} ${styles.cloudPaused}`} aria-hidden="true">
            <div className={styles.cloudDriftMid} />
            <div className={styles.cloudTopWisp} />
            <div className={styles.cloudBottomBank} />
            <div className={styles.cloudFrame} />
          </div>
          <div className={styles.tint} />
        </div>

        <div className={styles.topCloudFade} aria-hidden="true" />

        <div className={styles.content} ref={contentRef}>
          <header className={`${styles.block} ${styles.intro}`}>
            <p className={styles.eyebrow}>{content.eyebrow}</p>
            <h2 className={styles.headline}>
              {content.headlineLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </h2>
          </header>

          <section className={`${styles.block} ${styles.feature} ${styles.fL} ${styles.f1}`}>
            <svg className={styles.icon} viewBox="0 0 35 34" aria-hidden="true">
              <defs>
                <clipPath id="ga-discover-clip">
                  <circle cx="17.5" cy="17" r="9.80" />
                </clipPath>
              </defs>
              <circle
                cx="17.5"
                cy="17"
                r="16.5"
                fill="none"
                stroke="#F9F9F9"
                strokeWidth="1.9"
                strokeDasharray="3.6 3"
              />
              <circle cx="17.5" cy="17" r="9.80" fill="#F9F9F9" />
              <g stroke="#101215" strokeWidth="1.4" fill="none" clipPath="url(#ga-discover-clip)">
                <polygon points="17.5,10 20.5,17 17.5,24 14.5,17" fill="#101215" stroke="none" />
                <circle cx="17.5" cy="17" r="1.5" fill="#F9F9F9" stroke="none" />
              </g>
            </svg>
            <p className={styles.featureHeading}>
              {content.features[0].titleLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
            <p>
              {content.features[0].descLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
          </section>

          <section className={`${styles.block} ${styles.feature} ${styles.fR} ${styles.f2}`}>
            <svg className={styles.icon} viewBox="0 0 34 34" aria-hidden="true">
              <g fill="none" stroke="#F9F9F9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="8" r="3.5" fill="#F9F9F9" />
                <circle cx="26" cy="26" r="3.5" fill="#F9F9F9" />
                <path d="M11.5 8h7a5 5 0 0 1 0 10h-3a5 5 0 0 0 0 10h7" />
              </g>
            </svg>
            <p className={styles.featureHeading}>
              {content.features[1].titleLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
            <p>
              {content.features[1].descLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
          </section>

          <section className={`${styles.block} ${styles.feature} ${styles.fL} ${styles.f3}`}>
            <svg className={styles.icon} viewBox="0 0 34 34" aria-hidden="true">
              <g fill="none" stroke="#F9F9F9" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 25l8.5-12 6 8 4.5-6 9 10H3z" />
                <circle cx="23.5" cy="9.5" r="2.8" fill="#F9F9F9" stroke="none" />
              </g>
            </svg>
            <p className={styles.featureHeading}>
              {content.features[2].titleLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
            <p>
              {content.features[2].descLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
          </section>

          <section className={`${styles.block} ${styles.feature} ${styles.fR} ${styles.f4}`}>
            <svg className={styles.icon} viewBox="0 0 34 34" aria-hidden="true">
              <circle
                cx="17"
                cy="17"
                r="16"
                fill="none"
                stroke="#F9F9F9"
                strokeWidth="1.9"
                strokeDasharray="3.6 3"
              />
              <circle cx="17" cy="17" r="10" fill="#F9F9F9" />
              <path
                d="M12.4 17.3l3.1 3.1 6.2-6.6"
                fill="none"
                stroke="#101215"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className={styles.featureHeading}>
              {content.features[3].titleLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
            <p>
              {content.features[3].descLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
          </section>

          <section className={`${styles.block} ${styles.feature} ${styles.fC} ${styles.f5}`}>
            <svg className={styles.icon} viewBox="0 0 34 34" aria-hidden="true">
              <g fill="none" stroke="#F9F9F9" strokeWidth="3" strokeLinejoin="miter">
                <path d="M6 8l9 9-9 9" />
                <path d="M17 8l9 9-9 9" />
              </g>
            </svg>
            <p className={styles.featureHeading}>
              {content.features[4].titleLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
            <p>
              {content.features[4].descLines.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </p>
          </section>
        </div>
      </div>

      <section className={styles.cloud} aria-labelledby="ga-services-title">
        <div className={styles.cloudIn}>
          <div className={styles.servicesSection}>
            <header className={styles.servicesHead}>
              <h2 id="ga-services-title">
                <span>{content.servicesHeading}</span>
                <span className={styles.dim}>{content.servicesHeadingDim}</span>
              </h2>
              <p>{content.servicesParagraph}</p>
            </header>

            <ol className={styles.serviceRows}>
              {(services.length > 0
                ? services.map((s) => ({
                    title: s.title,
                    subtitle: s.badge || s.shortTitle || s.title,
                    description: s.summary || s.description,
                    cta: s.ctaLabel || "Explore Service",
                    href: s.href || `/services/${s.slug}`,
                  }))
                : content.serviceRows
              ).map((service) => (
                <li key={service.href + service.title}>
                  <div className={styles.serviceRow}>
                    <div className={styles.serviceLeft}>
                      <span className={styles.serviceTitle}>{service.title}</span>
                      <span className={styles.serviceSubtitle}>{service.subtitle}</span>
                    </div>
                    <div className={styles.serviceRight}>
                      <p className={styles.serviceDesc}>{service.description}</p>
                      <Link href={service.href} className={styles.serviceAction}>
                        {service.cta}
                        <span className={styles.serviceArrow} aria-hidden="true">
                          ↗
                        </span>
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
