"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { FAQItem, ServiceContent, Vehicle } from "@/types/cms";
import { resolveServiceSections } from "@/lib/serviceDefaults";
import { swatchFor } from "@/lib/vehicleColor";
import { GuidedRentalReservation } from "./GuidedRentalReservation";
import { DEFAULT_RENT_CAR_PAGE, fillText, type RentCarPageContent } from "@/lib/rentCarPage";
import { useCutout, useSiteImage } from "@/components/SiteImagesProvider";
import styles from "./RentACar.module.css";

/** Show only the specs that are filled in, so blank ones never leave stray "/" separators. */
function SpecLine({ parts }: { parts: (string | undefined)[] }) {
  const shown = parts.map((p) => (p ?? "").trim()).filter(Boolean);
  return (
    <>
      {shown.map((spec, i) => (
        <span key={`${spec}-${i}`} className="contents">
          {i > 0 && <span aria-hidden="true">/</span>}
          <span>{spec}</span>
        </span>
      ))}
    </>
  );
}

/** The daily rate typed in the admin, or null when the vehicle has no usable price ("Price on request"). */
function parseDailyRate(startingPrice: string | undefined): number | null {
  const digits = (startingPrice ?? "").replace(/[^\d]/g, "");
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function useAnimatedNumber(target: number, duration = 360): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === target) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
        setDisplay(target);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return display;
}

function useRevealOnScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

export function RentACarExperience({
  service,
  vehicles,
  faqs,
  whatsappFallback,
  content,
}: {
  service: ServiceContent;
  vehicles: Vehicle[];
  faqs: FAQItem[];
  whatsappFallback: string;
  content?: RentCarPageContent;
}) {
  const t = content ?? DEFAULT_RENT_CAR_PAGE;
  const lines = (text: string) =>
    text.split("\n").map((line, i) => (
      <span key={i}>
        {i > 0 && <br />}
        {line}
      </span>
    ));
  const cutout = useCutout();
  const siteImg = useSiteImage();
  const cutoutMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const v of vehicles) {
      map[v.id] = v.cutoutImage || cutout(v.slug, v.image);
    }
    return map;
  }, [vehicles, cutout]);

  // Preload both vehicle cutouts for zero-flicker switching
  useEffect(() => {
    Object.values(cutoutMap).forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [cutoutMap]);

  // Showroom state — strictly one vehicle rendered at a time (sequential exit -> swap -> enter)
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [hasSwitched, setHasSwitched] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = phase !== "idle";

  // Stable IDs for the first three vehicles (route Reserve Vehicle -> Estimate Transport)
  const estimatorVehicleIds = useMemo(
    () => new Set(vehicles.slice(0, 3).map((v) => v.id)),
    [vehicles]
  );

  // Calculator & Reservation shared state
  const defaultPickup = useMemo(() => addDaysIso(todayIso(), 1), []);
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    vehicles[0]?.id || ""
  );
  const [days, setDays] = useState(3);
  const [pickupDate, setPickupDate] = useState(defaultPickup);
  const [returnDate, setReturnDate] = useState(() =>
    addDaysIso(defaultPickup, 3)
  );

  // FAQ accordion state
  const [openFaqId, setOpenFaqId] = useState<string | null>("req-eligibility");

  const estimatorRef = useRef<HTMLElement>(null);
  const pickupInputRef = useRef<HTMLInputElement>(null);
  const returnInputRef = useRef<HTMLInputElement>(null);
  const durationInputRef = useRef<HTMLInputElement>(null);
  const reservationRef = useRef<HTMLElement>(null);
  const statsReveal = useRevealOnScroll<HTMLElement>();
  const story1Reveal = useRevealOnScroll<HTMLElement>();
  const story2Reveal = useRevealOnScroll<HTMLElement>();
  const story3Reveal = useRevealOnScroll<HTMLElement>();

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("vehicle");
    if (param) {
      const idx = vehicles.findIndex((v) => v.id === param || v.slug === param);
      if (idx >= 0) {
        setActiveIndex(idx);
        setSelectedVehicleId(vehicles[idx].id);
      }
    }
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
      if (enterTimer.current) clearTimeout(enterTimer.current);
    };
  }, [vehicles]);

  const activeVehicle = vehicles[activeIndex] || vehicles[0];
  const calcVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const dailyRate = parseDailyRate(calcVehicle?.startingPrice);
  const estimatedTotal = dailyRate === null ? 0 : dailyRate * days;
  const animatedTotal = useAnimatedNumber(estimatedTotal);

  function switchVehicle(nextIndex: number, dir: "next" | "prev") {
    if (vehicles.length < 2 || nextIndex === activeIndex || isTransitioning) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    setHasSwitched(true);
    setSlideDir(dir);

    if (prefersReduced) {
      setActiveIndex(nextIndex);
      setSelectedVehicleId(vehicles[nextIndex].id);
      return;
    }

    setPhase("exiting");
    exitTimer.current = setTimeout(() => {
      setActiveIndex(nextIndex);
      setSelectedVehicleId(vehicles[nextIndex].id);
      setPhase("entering");
      enterTimer.current = setTimeout(() => {
        setPhase("idle");
      }, 320);
    }, 280);
  }

  function handlePrev() {
    const next = (activeIndex - 1 + vehicles.length) % vehicles.length;
    switchVehicle(next, "prev");
  }

  function handleNext() {
    const next = (activeIndex + 1) % vehicles.length;
    switchVehicle(next, "next");
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) handleNext();
      else handlePrev();
    }
  }

  function handleShowroomKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    }
  }

  function handlePickupChange(val: string) {
    setPickupDate(val);
    if (val) {
      setReturnDate(addDaysIso(val, days));
    }
  }

  function handleReturnChange(val: string) {
    setReturnDate(val);
    if (val && pickupDate) {
      const start = new Date(`${pickupDate}T12:00:00`);
      const end = new Date(`${val}T12:00:00`);
      const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
      if (diff >= 1 && diff <= 30) {
        setDays(diff);
      }
    }
  }

  function handleSliderChange(nextDays: number) {
    setDays(nextDays);
    if (pickupDate) {
      setReturnDate(addDaysIso(pickupDate, nextDays));
    }
  }

  function scrollToEstimator(vehicleId: string) {
    setSelectedVehicleId(vehicleId);
    const idx = vehicles.findIndex((v) => v.id === vehicleId);
    if (idx >= 0 && !isTransitioning) setActiveIndex(idx);
    estimatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    setTimeout(() => {
      const targetInput = !pickupDate
        ? pickupInputRef.current
        : !returnDate
          ? returnInputRef.current
          : durationInputRef.current;
      targetInput?.focus({ preventScroll: true });
    }, 450);
  }

  function scrollToReservation(vehicleId?: string) {
    if (vehicleId) {
      setSelectedVehicleId(vehicleId);
      const idx = vehicles.findIndex((v) => v.id === vehicleId);
      if (idx >= 0 && !isTransitioning) setActiveIndex(idx);
    }
    reservationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function reserveVehicle(vehicleId?: string) {
    const targetId = vehicleId || activeVehicle?.id;
    if (targetId && estimatorVehicleIds.has(targetId)) {
      scrollToEstimator(targetId);
      return;
    }
    scrollToReservation(targetId);
  }

  // Combine verified rental requirements + FAQs into one clean text accordion
  const accordionItems = useMemo(() => {
    const reqItems = [
      {
        id: "req-eligibility",
        question: t.reqEligibilityQ,
        answer: t.reqEligibilityA,
      },
      {
        id: "req-documents",
        question: t.reqDocumentsQ,
        answer: service.requirements?.join(" / ") || t.reqDocumentsA,
      },
      {
        id: "req-deposit",
        question: t.reqDepositQ,
        answer: t.reqDepositA,
      },
    ];
    return [
      ...reqItems,
      ...faqs.map((f) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
      })),
    ];
  }, [faqs, service.requirements, t]);

  if (!activeVehicle) return null;

  const effectiveWhatsapp = service.whatsappNumber || whatsappFallback;
  const brandEyebrow = (
    activeVehicle.manufacturer ||
    activeVehicle.name.trim().split(/\s+/)[0] ||
    "GA TOURS"
  ).toUpperCase();
  const backdropWord = (
    activeVehicle.backdropWord ||
    activeVehicle.shortName ||
    activeVehicle.name
  ).toUpperCase();
  const storySections = resolveServiceSections(service.slug, service.sections);
  const storyFallbackImgs = [siteImg("rentWagon1"), siteImg("rentWagon2"), siteImg("rentHero")];
  const storyBandClasses = [styles.storyBandA, styles.storyBandB, styles.storyBandC];
  const storyReveals = [story1Reveal, story2Reveal, story3Reveal];

  return (
    <div className={styles.pageRoot}>
      {/* ==================================================================
          01. INTERACTIVE HERO SHOWROOM
          ================================================================== */}
      <section
        className={styles.showroom}
        aria-label={fillText(t.ariaShowcase, { vehicle: activeVehicle.name })}
        tabIndex={0}
        onKeyDown={handleShowroomKeyDown}
      >
        <div className={`${styles.container} ${styles.showroomInner}`}>
          <p className={styles.brandEyebrow}>
            <span>{brandEyebrow}</span>
          </p>

          <div
            className={styles.stageWrap}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.backdropTitleWrap} aria-hidden="true">
              <h1 className={styles.backdropTitle}>{backdropWord}</h1>
            </div>

            {vehicles.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                disabled={isTransitioning}
                aria-label={t.ariaPrev}
                className={`${styles.navArrow} ${styles.navPrev}`}
              >
                <ChevronLeft size={22} />
              </button>
            )}

            <div className={styles.vehicleStage}>
              <div className={styles.groundShadow} aria-hidden="true" />

              <div
                key={`${activeVehicle.id}-${phase}`}
                className={`${styles.vehicleLayer} ${
                  !hasSwitched
                    ? styles.vehicleEntrance
                    : phase === "exiting"
                      ? slideDir === "next"
                        ? styles.slideOutToLeft
                        : styles.slideOutToRight
                      : phase === "entering"
                        ? slideDir === "next"
                          ? styles.slideInFromRight
                          : styles.slideInFromLeft
                        : ""
                }`}
              >
                <img
                  src={cutoutMap[activeVehicle.id]}
                  alt={fillText(t.altVehicleColor, { vehicle: activeVehicle.name, color: activeVehicle.specs.color })}
                  className={styles.vehicleImg}
                  fetchPriority="high"
                  decoding="async"
                  draggable={false}
                />
              </div>
            </div>

            {vehicles.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                disabled={isTransitioning}
                aria-label={t.ariaNext}
                className={`${styles.navArrow} ${styles.navNext}`}
              >
                <ChevronRight size={22} />
              </button>
            )}
          </div>

          {/* Color switcher + Crossfading vehicle metadata */}
          <div className={styles.showroomMeta}>
            <div className={styles.colorSwitcher} role="tablist" aria-label={t.ariaColors}>
              {vehicles.map((v, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    disabled={isTransitioning}
                    onClick={() =>
                      switchVehicle(idx, idx > activeIndex ? "next" : "prev")
                    }
                    className={`${styles.colorPill} ${
                      isActive ? styles.colorPillActive : ""
                    }`}
                  >
                    <span
                      className={styles.swatch}
                      style={{
                        backgroundColor:
                          swatchFor(v.specs.color, v.specs.swatch),
                      }}
                      aria-hidden="true"
                    />
                    <span>{v.specs.color}</span>
                  </button>
                );
              })}
            </div>

            <div key={activeVehicle.id} className={styles.infoCrossfade}>
              <span className={styles.modelLabel}>{activeVehicle.name}</span>
              <span aria-hidden="true">/</span>
              <span className={styles.priceTag}>
                {parseDailyRate(activeVehicle.startingPrice) === null ? (
                  t.noPriceLabel
                ) : (
                  <>
                    {activeVehicle.startingPrice}{" "}
                    <span className={styles.priceUnit}>{t.perDayLabel}</span>
                  </>
                )}
              </span>
              <span aria-hidden="true">/</span>
              <span className={styles.availabilityChip}>
                <span className={styles.availabilityDot} aria-hidden="true" />
                {activeVehicle.availabilityNote}
              </span>
            </div>

            <div className={styles.quickSpecs}>
              <SpecLine
                parts={[
                  activeVehicle.specs.capacity,
                  activeVehicle.specs.transmission,
                  activeVehicle.specs.fuelType,
                  activeVehicle.specs.ac,
                ]}
              />
            </div>
          </div>

          <div className={styles.showroomActions}>
            <button
              type="button"
              onClick={() => reserveVehicle(activeVehicle.id)}
              className={styles.primaryBtn}
            >
              {t.heroReserveLabel}
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => setDetailsOpen((o) => !o)}
              aria-expanded={detailsOpen}
              className={styles.secondaryBtn}
            >
              {detailsOpen ? t.heroDetailsCloseLabel : t.heroDetailsOpenLabel}
              <ChevronDown
                size={16}
                style={{
                  transform: detailsOpen ? "rotate(180deg)" : "none",
                  transition: "transform 260ms ease",
                }}
              />
            </button>
          </div>

          <div className={styles.counterWrap} aria-live="polite">
            <span className={styles.counterActive}>
              {String(activeIndex + 1).padStart(2, "0")}
            </span>
            <span>/</span>
            <span>{String(vehicles.length).padStart(2, "0")}</span>
          </div>
        </div>
      </section>

      {/* ==================================================================
          02. EXPANDABLE VEHICLE INFORMATION PANEL
          ================================================================== */}
      <div
        className={`${styles.detailsCollapse} ${
          detailsOpen ? styles.detailsCollapseOpen : ""
        }`}
        aria-hidden={!detailsOpen}
      >
        <div className={styles.detailsInner}>
          <div className={`${styles.container} ${styles.detailsContent}`}>
            <div className={styles.detailsGrid}>
              <div>
                <p className="max-w-xl text-sm leading-relaxed text-neutral-600">
                  {activeVehicle.description}
                </p>
                <dl className={`${styles.specMatrix} mt-5`}>
                  <div className={styles.specCell}>
                    <dt>{t.detailsSpecTransmission}</dt>
                    <dd>{activeVehicle.specs.transmission}</dd>
                  </div>
                  <div className={styles.specCell}>
                    <dt>{t.detailsSpecCapacity}</dt>
                    <dd>{activeVehicle.specs.capacity}</dd>
                  </div>
                  <div className={styles.specCell}>
                    <dt>{t.detailsSpecPowertrain}</dt>
                    <dd>{activeVehicle.specs.fuelType}</dd>
                  </div>
                  <div className={styles.specCell}>
                    <dt>{t.detailsSpecAc}</dt>
                    <dd>{activeVehicle.specs.ac}</dd>
                  </div>
                  <div className={styles.specCell}>
                    <dt>{t.detailsSpecLuggage}</dt>
                    <dd>{activeVehicle.specs.luggage}</dd>
                  </div>
                  <div className={styles.specCell}>
                    <dt>{t.detailsSpecPrice}</dt>
                    <dd>
                      {parseDailyRate(activeVehicle.startingPrice) === null
                      ? t.noPriceLabel
                      : `${activeVehicle.startingPrice}${activeVehicle.priceUnit ? ` (${activeVehicle.priceUnit})` : ""}`}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className={styles.conditionsBox}>
                <p className={styles.sectionEyebrow}>{t.detailsConditionsHeading}</p>
                <ul className={styles.conditionsList}>
                  {(service.requirements || []).map((req) => (
                    <li key={req} className="flex items-start gap-2">
                      <Check
                        size={15}
                        className="mt-0.5 shrink-0 text-[#4b5642]"
                      />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => reserveVehicle(activeVehicle.id)}
                  className={`${styles.primaryBtn} mt-6`}
                >
                  {fillText(t.detailsReserveLabel, { vehicle: activeVehicle.shortName })}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================
          03. COMPANY & VEHICLE STATISTICS STRIP
          ================================================================== */}
      <section
        ref={statsReveal.ref}
        className={`${styles.statsStrip} ${
          statsReveal.visible ? styles.inView : ""
        }`}
        aria-label={t.ariaStats}
      >
        <div className={styles.container}>
          <div className={styles.statsGrid}>
            {[
              {
                value: String(vehicles.length).padStart(2, "0"),
                label: t.stat1Label,
              },
              { value: t.stat2Value, label: t.stat2Label },
              { value: t.stat3Value, label: t.stat3Label },
              { value: t.stat4Value, label: t.stat4Label },
            ].map((stat, idx) => (
              <div
                key={stat.label}
                className={styles.statItem}
                style={{ "--stagger": idx } as React.CSSProperties}
              >
                <strong className={styles.statValue}>{stat.value}</strong>
                <span className={styles.statLabel}>{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================================
          04. AVAILABLE FLEET — FIND YOUR PERFECT RIDE.
          ================================================================== */}
      <section className={styles.fleetSection} aria-labelledby="fleet-heading">
        <div className={styles.container}>
          <h2 id="fleet-heading" className={styles.sectionDisplay}>
            {lines(t.fleetHeading)}
          </h2>
          <p className={styles.sectionLead}>
            {t.fleetLead}
          </p>

          <div className={styles.fleetGrid}>
            {vehicles.map((vehicle) => (
              <article key={vehicle.id} className={styles.catalogueItem}>
                <div className={styles.catalogueStage}>
                  <img
                    src={cutoutMap[vehicle.id]}
                    alt={fillText(t.altVehicleColor, { vehicle: vehicle.name, color: vehicle.specs.color })}
                    className={styles.catalogueImg}
                    loading="lazy"
                  />
                </div>

                <div className={styles.catalogueHead}>
                  <h3 className={styles.catalogueTitle}>{vehicle.name}</h3>
                  <span className={styles.catalogueRate}>
                    {parseDailyRate(vehicle.startingPrice) === null ? (
                      t.noPriceLabel
                    ) : (
                      <>
                        {vehicle.startingPrice}{" "}
                        <span className={styles.priceUnit}>{t.perDayLabel}</span>
                      </>
                    )}
                  </span>
                </div>

                <div className={styles.catalogueColor}>
                  <span
                    className={styles.swatch}
                    style={{
                      backgroundColor:
                        swatchFor(vehicle.specs.color, vehicle.specs.swatch),
                    }}
                    aria-hidden="true"
                  />
                  <SpecLine parts={[vehicle.specs.color, vehicle.specs.year]} />
                </div>

                <div className={styles.catalogueSpecs}>
                  <SpecLine
                    parts={[
                      vehicle.specs.capacity,
                      vehicle.specs.transmission,
                      vehicle.specs.fuelType,
                      vehicle.specs.ac,
                    ]}
                  />
                </div>

                <div className={styles.catalogueActions}>
                  <button
                    type="button"
                    onClick={() => reserveVehicle(vehicle.id)}
                    className={styles.reserveInlineBtn}
                  >
                    {t.fleetReserveLabel}
                    <ArrowRight size={15} className={styles.reserveArrow} />
                  </button>
                  <Link
                    href={`/rent-a-car/${vehicle.slug}`}
                    className={styles.detailsLink}
                  >
                    {t.fleetDetailsLabel}
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================================
          05. WHY RENT WITH GA TOURS — EDITABLE EDITORIAL SECTIONS (FROM DB)
          ================================================================== */}
      {storySections.map((sec, idx) => {
        const rev = storyReveals[idx];
        const bandClass = storyBandClasses[idx % storyBandClasses.length];
        const isReversed = idx % 2 === 1;
        const imgSrc = sec.image || storyFallbackImgs[idx % storyFallbackImgs.length];
        return (
          <section
            key={sec.id || `${sec.title}-${idx}`}
            ref={rev?.ref}
            className={`${styles.storyBand} ${bandClass} ${
              !rev || rev.visible ? styles.inView : ""
            }`}
          >
            <div
              className={`${styles.container} ${styles.storyGrid} ${
                isReversed ? styles.storyReverse : ""
              }`}
            >
              <div className={styles.storyMedia}>
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={sec.title}
                    className={styles.storyImg}
                    loading="lazy"
                  />
                ) : (
                  <div className="h-full min-h-[240px] w-full bg-surface-alt" />
                )}
              </div>
              <div className={styles.storyCopy}>
                <h2 className={styles.storyHeading}>{sec.title}</h2>
                {sec.description && <p className={styles.storyText}>{sec.description}</p>}
                {sec.points && sec.points.length > 0 && (
                  <ul className={styles.storyPoints}>
                    {sec.points.map((pt, pIdx) => (
                      <li key={`${sec.id}-pt-${pIdx}`}>
                        <Check size={16} className="text-[#4b5642]" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        );
      })}

      {/* ==================================================================
          06. INTERACTIVE RENTAL PRICE CALCULATOR (ESTIMATE TRANSPORT)
          ================================================================== */}
      <section
        id="estimate-transport"
        ref={estimatorRef}
        className={styles.calcSection}
        aria-labelledby="calc-heading"
      >
        <div className={styles.container}>
          <h2 id="calc-heading" className={styles.sectionDisplay}>
            {lines(t.calcHeading)}
          </h2>

          <div className={styles.calcCard}>
            <div className={styles.calcLeft}>
              <div>
                <h3 className={styles.catalogueTitle}>
                  {calcVehicle?.name}
                </h3>
                <p className="mt-1 text-sm text-neutral-600">
                  {calcVehicle?.specs.color} / {calcVehicle?.specs.transmission} /{" "}
                  {calcVehicle?.specs.fuelType}
                </p>
              </div>

              <div className={styles.calcPhotoWrap}>
                <img
                  key={calcVehicle?.id}
                  src={cutoutMap[calcVehicle?.id]}
                  alt={calcVehicle?.name}
                  className={styles.calcPhoto}
                  loading="lazy"
                />
              </div>

              <div className="flex items-baseline justify-between border-t border-neutral-200 pt-4">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  {t.calcDailyRateLabel}
                </span>
                <span className="font-serif text-xl font-extrabold text-neutral-900">
                  {dailyRate === null ? (
                    t.noPriceLabel
                  ) : (
                    <>
                      {t.calcCurrency} {dailyRate.toLocaleString("en-US")}{" "}
                      <span className={styles.priceUnit}>{t.perDayLabel}</span>
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className={styles.calcRight}>
              <div>
                <span className={styles.fieldLabel}>{t.calcSelectLabel}</span>
                <div className={styles.calcSelectorRow}>
                  {vehicles.map((v) => {
                    const active = v.id === calcVehicle?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVehicleId(v.id)}
                        className={`${styles.calcVehicleOption} ${
                          active ? styles.calcVehicleOptionActive : ""
                        }`}
                      >
                        <span
                          className={styles.swatch}
                          style={{
                            backgroundColor:
                              swatchFor(v.specs.color, v.specs.swatch),
                          }}
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="block text-xs font-bold text-neutral-900">
                            {v.shortName}
                          </strong>
                          <span className="block text-[11px] text-neutral-500">
                            {v.specs.color}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.calcDatesRow}>
                <div>
                  <label htmlFor="calc-pickup" className={styles.fieldLabel}>
                    {t.calcPickupLabel}
                  </label>
                  <input
                    ref={pickupInputRef}
                    id="calc-pickup"
                    type="date"
                    value={pickupDate}
                    min={todayIso()}
                    onChange={(e) => handlePickupChange(e.target.value)}
                    className={styles.input}
                  />
                </div>
                <div>
                  <label htmlFor="calc-return" className={styles.fieldLabel}>
                    {t.calcReturnLabel}
                  </label>
                  <input
                    ref={returnInputRef}
                    id="calc-return"
                    type="date"
                    value={returnDate}
                    min={pickupDate || todayIso()}
                    onChange={(e) => handleReturnChange(e.target.value)}
                    className={styles.input}
                  />
                </div>
              </div>

              <div>
                <div className={styles.sliderHeader}>
                  <label htmlFor="calc-days" className={styles.fieldLabel}>
                    {t.calcDurationLabel}
                  </label>
                  <span className={styles.sliderDays}>
                    {days} {days === 1 ? t.calcDayWord : t.calcDaysWord}
                  </span>
                </div>
                <input
                  ref={durationInputRef}
                  id="calc-days"
                  type="range"
                  min={1}
                  max={30}
                  value={days}
                  onChange={(e) => handleSliderChange(Number(e.target.value))}
                  className={styles.rangeSlider}
                />
                <div className={styles.sliderTicks}>
                  <span>{t.calcTick1}</span>
                  <span>{t.calcTick2}</span>
                  <span>{t.calcTick3}</span>
                  <span>{t.calcTick4}</span>
                </div>
              </div>

              <div className={styles.totalBox}>
                <div className={styles.totalTop}>
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                    {t.calcTotalLabel}
                  </span>
                  <span className={styles.totalAmount}>
                    {dailyRate === null
                      ? t.noPriceLabel
                      : `${t.calcCurrency} ${animatedTotal.toLocaleString("en-US")}`}
                  </span>
                </div>
                <p className={styles.totalNote}>
                  {dailyRate === null ? (
                    t.calcNoPriceNote
                  ) : (
                    <>
                      {t.calcCurrency} {dailyRate.toLocaleString("en-US")} × {days}{" "}
                      {days === 1 ? t.calcDayWord : t.calcDaysWord}. {t.calcNote}
                    </>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => scrollToReservation(calcVehicle?.id)}
                className={`${styles.primaryBtn} w-full`}
              >
                {t.calcContinueLabel}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================
          07. GUIDED RESERVATION EXPERIENCE
          ================================================================== */}
      <section
        id="rent-reservation"
        ref={reservationRef}
        className={styles.reservationSection}
        aria-labelledby="reservation-heading"
      >
        <div className={styles.container}>
          <h2 id="reservation-heading" className={styles.sectionDisplay}>
            {t.reserveHeading}
          </h2>

          <GuidedRentalReservation
            vehicles={vehicles}
            preset={{
              vehicleId: selectedVehicleId,
              pickupDate,
              returnDate,
              days,
              dailyRate,
              cutoutMap,
            }}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              const idx = vehicles.findIndex((v) => v.id === id);
              if (idx >= 0) setActiveIndex(idx);
            }}
            whatsappFallback={effectiveWhatsapp}
            content={t}
          />
        </div>
      </section>

      {/* ==================================================================
          08. RENTAL REQUIREMENTS & FAQ
          ================================================================== */}
      <section className={styles.faqSection} aria-labelledby="faq-heading">
        <div className={styles.container} style={{ maxWidth: 920 }}>
          <h2 id="faq-heading" className={styles.sectionDisplay}>
            {t.faqHeading}
          </h2>

          <div className={styles.faqList}>
            {accordionItems.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className={`${styles.faqItem} ${isOpen ? styles.faqOpen : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    className={styles.faqTrigger}
                  >
                    <span className={styles.faqQuestion}>{item.question}</span>
                    <ChevronDown size={18} className={styles.faqChevron} />
                  </button>
                  <div className={styles.faqPanel}>
                    <div className={styles.faqPanelInner}>
                      <p className={styles.faqAnswer}>{item.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
