"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import styles from "./freight.module.css";

const POSTER_SRC = "/images/sri-lanka-train-poster.webp";
const VIDEO_HD = "/videos/sri-lanka-train-aerial.mp4";
const VIDEO_SD = "/videos/sri-lanka-train-aerial-720p.mp4";
const VIDEO_MOBILE = "/videos/sri-lanka-train-aerial-mobile.mp4";

const CLIMB = 0.62;

const SERVICE_CATEGORIES = [
  {
    title: "TOURISM",
    subtitle: "Explore Sri Lanka",
    description:
      "Discover breathtaking landscapes, rich cultural heritage and unforgettable adventures. Experience the island through journeys designed around you.",
    cta: "Explore Tours",
    href: "/tourism",
  },
  {
    title: "RENT A CAR",
    subtitle: "Freedom to Explore",
    description:
      "From everyday journeys to extraordinary road trips, find the right vehicle for your needs. Travel comfortably, conveniently and at your own pace.",
    cta: "Browse Vehicles",
    href: "/rent-a-car",
  },
  {
    title: "WEDDINGS & EVENTS",
    subtitle: "Make Every Moment Special",
    description:
      "From intimate weddings to grand celebrations, bring your vision to life with thoughtful planning, elegant details and memorable experiences.",
    cta: "Explore Weddings & Events",
    href: "/wedding-and-events",
  },
] as const;

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
  };
};

type RecorderWindow = Window & {
  __recTime?: (video: HTMLVideoElement, seconds: number) => number | null;
};

export default function FreightScroll() {
  preload(POSTER_SRC, { as: "image", fetchPriority: "high" });

  const trackRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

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

    const nextSrc = pickSource();
    if (!clip.currentSrc.endsWith(nextSrc)) {
      clip.src = nextSrc;
      clip.load();
    }

    let end = 1;
    let knee = 0.8;

    const measure = () => {
      const vh = window.innerHeight || 800;
      const last = content.lastElementChild as HTMLElement | null;
      if (!last) return;
      const bottom = last.offsetTop + last.offsetHeight;
      end = Math.max(vh, bottom + vh * 0.25);
      knee = Math.min(0.95, Math.max(0.05, bottom / end));
      const nextHeight = `${Math.round(end + vh * 0.35)}px`;
      if (track.style.height !== nextHeight) {
        track.style.height = nextHeight;
      }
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
    window.addEventListener("resize", measure);
    if (document.fonts) {
      document.fonts.ready.then(measure);
    }

    let want = 0;
    let cur = 0;
    let rafId = 0;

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

    let recDriver: HTMLElement | null = null;
    let recAnimation: Animation | null = null;

    if (isRec) {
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
      const tick = () => {
        want = toClip(progress()) * span();
        if (reducedMotion.matches) {
          cur = want;
        } else {
          cur += (want - cur) * 0.22;
          if (Math.abs(want - cur) < 1 / 240) cur = want;
        }
        seek(cur);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", measure);
      clip.removeEventListener("loadedmetadata", onMediaReady);
      clip.removeEventListener("loadeddata", onMediaReady);
      clip.removeEventListener("seeked", onSeeked);
      if (recAnimation) recAnimation.cancel();
      if (recDriver) recDriver.remove();
      if (isRec) {
        delete (window as RecorderWindow).__recTime;
      }
    };
  }, []);

  return (
    <div className={styles.root}>
      <div className={styles.track} ref={trackRef}>
        <div className={styles.scene}>
          <video
            ref={videoRef}
            muted
            playsInline
            preload="auto"
            poster={POSTER_SRC}
            aria-label="Aerial view of a train winding through misty Sri Lankan mountain forests seen through clouds"
          />
          <div className={styles.cloudVeil} aria-hidden="true">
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
            <p className={styles.eyebrow}>The GA Tours Experience</p>
            <h2 className={styles.headline}>
              <span>Every</span>
              <span>journey</span>
              <span>tells a</span>
              <span>story.</span>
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
            <h3>
              <span>Discover</span>
              <span>the unseen</span>
            </h3>
            <p>
              <span>Go beyond the familiar and uncover</span>
              <span>the hidden beauty of Sri Lanka.</span>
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
            <h3>
              <span>Journey</span>
              <span>your way</span>
            </h3>
            <p>
              <span>Travel at your own pace, with experiences</span>
              <span>shaped around your interests.</span>
            </p>
          </section>

          <section className={`${styles.block} ${styles.feature} ${styles.fL} ${styles.f3}`}>
            <svg className={styles.icon} viewBox="0 0 34 34" aria-hidden="true">
              <g fill="none" stroke="#F9F9F9" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 25l8.5-12 6 8 4.5-6 9 10H3z" />
                <circle cx="23.5" cy="9.5" r="2.8" fill="#F9F9F9" stroke="none" />
              </g>
            </svg>
            <h3>
              <span>Live</span>
              <span>the island</span>
            </h3>
            <p>
              <span>Immerse yourself in authentic culture,</span>
              <span>timeless traditions and breathtaking</span>
              <span>landscapes.</span>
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
            <h3>
              <span>Every detail</span>
              <span>matters</span>
            </h3>
            <p>
              <span>From your first arrival to your final</span>
              <span>destination, enjoy a thoughtfully</span>
              <span>planned journey.</span>
            </p>
          </section>

          <section className={`${styles.block} ${styles.feature} ${styles.fC} ${styles.f5}`}>
            <svg className={styles.icon} viewBox="0 0 34 34" aria-hidden="true">
              <g fill="none" stroke="#F9F9F9" strokeWidth="3" strokeLinejoin="miter">
                <path d="M6 8l9 9-9 9" />
                <path d="M17 8l9 9-9 9" />
              </g>
            </svg>
            <h3>
              <span>Beyond the</span>
              <span>destination</span>
            </h3>
            <p>
              <span>Because the greatest journeys are not</span>
              <span>just about places, but how they make</span>
              <span>you feel.</span>
            </p>
          </section>
        </div>
      </div>

      <section className={styles.cloud} aria-labelledby="ga-services-title">
        <div className={styles.cloudIn}>
          <div className={styles.servicesSection}>
            <header className={styles.servicesHead}>
              <h2 id="ga-services-title">
                <span>Your plans.</span>
                <span className={styles.dim}>Our services.</span>
              </h2>
              <p>
                Choose the service that suits your needs. From exploring Sri Lanka and renting a
                vehicle to celebrating special occasions, we&apos;re here for every journey.
              </p>
            </header>

            <ol className={styles.serviceRows}>
              {SERVICE_CATEGORIES.map((service) => (
                <li key={service.href}>
                  <Link href={service.href} className={styles.serviceRow}>
                    <div className={styles.serviceLeft}>
                      <span className={styles.serviceTitle}>{service.title}</span>
                      <span className={styles.serviceSubtitle}>{service.subtitle}</span>
                    </div>
                    <div className={styles.serviceRight}>
                      <p className={styles.serviceDesc}>{service.description}</p>
                      <span className={styles.serviceAction}>
                        {service.cta}
                        <span className={styles.serviceArrow} aria-hidden="true">
                          ↗
                        </span>
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
