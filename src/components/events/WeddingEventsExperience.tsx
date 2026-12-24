"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
} from "lucide-react";
import type { FAQItem, ServiceContent, Vehicle } from "@/types/cms";
import { buildWhatsAppUrl } from "@/lib/utils";
import { resolveServiceSections } from "@/lib/serviceDefaults";
import { DEFAULT_EVENTS_PAGE, type EventsPageContent } from "@/lib/eventsPage";
import { useCutout, useSiteImage } from "@/components/SiteImagesProvider";
import {
  blurActiveFormField,
  captureFormScrollSnapshot,
  isMobileOrTouchViewport,
  stabilizeFormStepScroll,
  type StepScrollSnapshot,
} from "@/lib/formScroll";
import styles from "../tourism/Tourism.module.css";

interface EventHeroCopy {
  manufacturer: string;
  backdropWord: string;
  headline: string;
  description: string;
  specs: string[];
  cutout: string;
}

const EVENT_HERO_BY_SLUG: Record<string, EventHeroCopy> = {
  "mercedes-benz-sedan": {
    manufacturer: "MERCEDES-BENZ",
    backdropWord: "MERCEDES",
    headline: "Arrive in Elegance.",
    description:
      "Make your special day unforgettable with timeless luxury, exceptional comfort and professional chauffeur service.",
    specs: ["3–4 Passengers", "Automatic", "Petrol"],
    cutout: "",
  },
  "toyota-prado": {
    manufacturer: "TOYOTA",
    backdropWord: "PRADO",
    headline: "Make Every Arrival Remarkable.",
    description:
      "Experience premium comfort and a commanding presence for weddings, VIP journeys and exclusive events.",
    specs: ["6 Passengers", "Automatic", "Diesel"],
    cutout: "",
  },
};

const EVENT_OCCASIONS = [
  {
    title: "Wedding Car Hire",
    description: "A memorable arrival for your most important day.",
  },
  {
    title: "Bridal Transport",
    description: "Comfortable and elegant transportation for the bride.",
  },
  {
    title: "Photography Transport",
    description: "Beautiful vehicles for wedding and engagement photoshoots.",
  },
  {
    title: "Corporate Events",
    description: "Professional transportation for business occasions.",
  },
  {
    title: "VIP Transport",
    description: "Discreet and comfortable executive travel.",
  },
  {
    title: "Special Occasions",
    description: "Luxury transportation for celebrations and anniversaries.",
  },
] as const;

const EVENT_TYPE_OPTIONS = EVENT_OCCASIONS.map((o) => o.title);

interface SubmittedResult {
  reference: string;
  whatsappMessage: string;
}

export function WeddingEventsExperience({
  service,
  vehicles,
  faqs,
  whatsappFallback,
  content,
}: {
  service?: ServiceContent;
  vehicles: Vehicle[];
  faqs: FAQItem[];
  whatsappFallback: string;
  content?: EventsPageContent;
}) {
  const t = content ?? DEFAULT_EVENTS_PAGE;
  const cutout = useCutout();
  const siteImg = useSiteImage();
  const occasionSections = useMemo(
    () => resolveServiceSections(service?.slug || "wedding-and-events", service?.sections),
    [service],
  );
  const eventTypeOptions = useMemo(() => {
    const names = occasionSections.map((o) => o.title.trim()).filter(Boolean);
    return names.length > 0 ? names : EVENT_TYPE_OPTIONS;
  }, [occasionSections]);
  const durationOptions = useMemo(() => {
    const list = t.durationOptions.split("\n").map((x) => x.trim()).filter(Boolean);
    return list.length > 0 ? list : DEFAULT_EVENTS_PAGE.durationOptions.split("\n");
  }, [t.durationOptions]);
  // Preload transparent cutouts
  useEffect(() => {
    vehicles.forEach((v) => {
      const src = v.cutoutImage || cutout(v.slug, v.image);
      const img = new window.Image();
      img.src = src;
    });
  }, [vehicles, cutout]);

  // Sequential single-vehicle carousel (zero overlap, rapid-click safe)
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [hasSwitched, setHasSwitched] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = phase !== "idle";

  const galleryRailRef = useRef<HTMLDivElement>(null);
  const quoteSectionRef = useRef<HTMLElement>(null);
  const quoteCardWrapRef = useRef<HTMLDivElement>(null);
  const scrollSnapshotRef = useRef<StepScrollSnapshot | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const eventDateRef = useRef<HTMLInputElement>(null);
  const venueRef = useRef<HTMLInputElement>(null);
  const pickupRef = useRef<HTMLInputElement>(null);

  // Event quotation form state (preserves all existing fields & validation)
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || "");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [eventType, setEventType] = useState<string>("");
  const [pickupDate, setPickupDate] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmittedResult | null>(null);

  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id || null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("vehicle");
    if (param) {
      const idx = vehicles.findIndex((v) => v.id === param || v.slug === param);
      if (idx >= 0) {
        setActiveIndex(idx);
        setVehicleId(vehicles[idx].id);
      }
    }
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
      if (enterTimer.current) clearTimeout(enterTimer.current);
    };
  }, [vehicles]);

  const activeVehicle = vehicles[activeIndex] || vehicles[0];
  const selectedQuoteVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || vehicles[0],
    [vehicles, vehicleId]
  );

  const eventTypeValue = eventType || eventTypeOptions[0] || "";
  const durationValue =
    duration || (durationOptions.includes(t.durationDefault) ? t.durationDefault : durationOptions[0] || "");

  function getVehicleCopy(v: Vehicle): EventHeroCopy {
    const copy = EVENT_HERO_BY_SLUG[v.slug];
    const manufacturer = (v.manufacturer || v.name.trim().split(/\s+/)[0] || copy?.manufacturer || "GA TOURS").toUpperCase();
    const backdropWord = (v.backdropWord || v.shortName || v.name || copy?.backdropWord || "").toUpperCase();
    const liveSpecs = [v.specs.capacity, v.specs.transmission, v.specs.fuelType].filter(Boolean);
    return {
      manufacturer,
      backdropWord,
      headline: v.heroHeadline || v.name || copy?.headline || "Arrive in Elegance.",
      description: v.tagline || copy?.description || "",
      specs: liveSpecs.length > 0 ? liveSpecs : copy?.specs || [],
      cutout: v.cutoutImage || cutout(v.slug, v.image),
    };
  }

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
      setVehicleId(vehicles[nextIndex].id);
      return;
    }

    setPhase("exiting");
    exitTimer.current = setTimeout(() => {
      setActiveIndex(nextIndex);
      setVehicleId(vehicles[nextIndex].id);
      setPhase("entering");
      enterTimer.current = setTimeout(() => {
        setPhase("idle");
      }, 320);
    }, 280);
  }

  function handlePrev() {
    switchVehicle((activeIndex - 1 + vehicles.length) % vehicles.length, "prev");
  }

  function handleNext() {
    switchVehicle((activeIndex + 1) % vehicles.length, "next");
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

  function focusFirstIncompleteField() {
    if (isMobileOrTouchViewport()) return;
    setTimeout(() => {
      if (!customerName.trim()) {
        nameRef.current?.focus({ preventScroll: true });
      } else if (!customerPhone.trim()) {
        phoneRef.current?.focus({ preventScroll: true });
      } else if (!pickupDate) {
        eventDateRef.current?.focus({ preventScroll: true });
      } else if (!eventLocation.trim()) {
        venueRef.current?.focus({ preventScroll: true });
      } else if (!pickupLocation.trim()) {
        pickupRef.current?.focus({ preventScroll: true });
      } else {
        nameRef.current?.focus({ preventScroll: true });
      }
    }, 450);
  }

  function handleRequestQuoteFromHero() {
    if (activeVehicle) {
      setVehicleId(activeVehicle.id);
    }
    quoteSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField();
  }

  function handleSelectOccasion(title: string) {
    setEventType(title);
    quoteSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField();
  }

  function scrollGallery(dir: "left" | "right") {
    const rail = galleryRailRef.current;
    if (!rail) return;
    rail.scrollBy({
      left: dir === "right" ? 360 : -360,
      behavior: "smooth",
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerName.trim() || !customerPhone.trim()) {
      setError(t.requiredError);
      return;
    }

    setSubmitting(true);
    try {
      const reference = `${t.referencePrefix.trim() || "GAT-EVT"}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const whatsappMessage = [
        t.whatsappGreeting,
        `${t.msgRef}: ${reference}`,
        selectedQuoteVehicle?.name ? `${t.msgVehicle}: ${selectedQuoteVehicle.name}` : "",
        `${t.msgOccasion}: ${eventTypeValue}`,
        pickupDate ? `${t.msgDate}: ${pickupDate}` : "",
        durationValue ? `${t.msgDuration}: ${durationValue}` : "",
        pickupLocation.trim() ? `${t.msgPickup}: ${pickupLocation.trim()}` : "",
        eventLocation.trim() ? `${t.msgVenue}: ${eventLocation.trim()}` : "",
        `${t.msgName}: ${customerName.trim()}`,
        `${t.msgPhone}: ${customerPhone.trim()}`,
        customerEmail.trim() ? `${t.msgEmail}: ${customerEmail.trim()}` : "",
        notes.trim() ? `${t.msgNotes}: ${notes.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      blurActiveFormField();
      scrollSnapshotRef.current = captureFormScrollSnapshot(quoteCardWrapRef.current);
      setResult({ reference, whatsappMessage });
    } finally {
      setSubmitting(false);
    }
  }

  // Keep confirmation card cleanly in view without upward scroll jumps on mobile
  useLayoutEffect(() => {
    const snapshot = scrollSnapshotRef.current;
    if (!snapshot) return;
    scrollSnapshotRef.current = null;
    return stabilizeFormStepScroll(quoteCardWrapRef.current, snapshot);
  }, [result]);

  if (!activeVehicle) return null;
  const heroCopy = getVehicleCopy(activeVehicle);
  const quoteCopy = getVehicleCopy(selectedQuoteVehicle);

  return (
    <div className={styles.pageRoot}>
      {/* ==================================================================
          01. CINEMATIC VEHICLE SHOWCASE
          ================================================================== */}
      <section
        className={styles.showroom}
        aria-label={t.ariaShowcase}
        tabIndex={0}
        onKeyDown={handleShowroomKeyDown}
        style={{
          background:
            "radial-gradient(ellipse 80% 65% at 50% 48%, #fffdf9 0%, #faf6ee 58%, #f1eadf 100%)",
        }}
      >
        <div className={`${styles.container} ${styles.showroomInner}`}>
          <p className={styles.brandEyebrow} style={{ color: "#968567" }}>
            <span>{heroCopy.manufacturer}</span>
          </p>

          <div
            className={styles.stageWrap}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.backdropTitleWrap} aria-hidden="true">
              <h1
                key={heroCopy.backdropWord}
                className={styles.backdropTitle}
                style={{ color: "rgba(150, 133, 103, 0.16)" }}
              >
                {heroCopy.backdropWord}
              </h1>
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
                  src={heroCopy.cutout}
                  alt={activeVehicle.name}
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

          <div className={styles.showroomMeta}>
            <div
              className={styles.vehicleSwitcher}
              role="tablist"
              aria-label={t.ariaChoose}
            >
              {vehicles.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  disabled={isTransitioning}
                  onClick={() =>
                    switchVehicle(idx, idx > activeIndex ? "next" : "prev")
                  }
                  className={`${styles.switcherPill} ${
                    idx === activeIndex ? styles.switcherPillActive : ""
                  }`}
                >
                  {v.name}
                </button>
              ))}
            </div>

            <div key={activeVehicle.id} className={styles.infoCrossfade}>
              <h2 className={styles.heroHeadline}>{heroCopy.headline}</h2>
              <p className={styles.heroDesc}>{heroCopy.description}</p>
              <div className={styles.quickSpecs}>
                {heroCopy.specs.map((spec, idx) => (
                  <span key={spec}>
                    {idx > 0 ? "/ " : ""}
                    {spec}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.showroomActions}>
            <button
              type="button"
              onClick={handleRequestQuoteFromHero}
              className={styles.primaryBtn}
            >
              {t.heroCtaLabel}
              <ArrowRight size={16} />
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
          02. EVENT SERVICES — EVERY SPECIAL OCCASION (HORIZONTAL GALLERY)
          ================================================================== */}
      <section
        className={styles.destinationsSection}
        style={{ background: "#f6f0e6" }}
        aria-labelledby="occasions-heading"
      >
        <div className={styles.container}>
          <div className={styles.destinationsHeader}>
            <div>
              <h2 id="occasions-heading" className={styles.sectionDisplay}>
                {t.occasionsHeading}
              </h2>
            </div>
            <div className={styles.galleryControls}>
              <button
                type="button"
                onClick={() => scrollGallery("left")}
                aria-label={t.ariaScrollLeft}
                className={styles.galleryArrowBtn}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollGallery("right")}
                aria-label={t.ariaScrollRight}
                className={styles.galleryArrowBtn}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>

        <div ref={galleryRailRef} className={styles.galleryRail}>
          {occasionSections.map((occasion, occasionIndex) => {
            const imgSrc =
              occasion.image ||
              siteImg(`eventOccasion${(occasionIndex % 6) + 1}`);
            return (
              <article key={occasion.id || occasion.title} className={styles.destCard}>
                <div className={styles.destImageWrap}>
                  {imgSrc ? (
                    <Image
                      src={imgSrc}
                      alt={occasion.title}
                      fill
                      sizes="(max-width: 767px) 82vw, 350px"
                      className={styles.destImage}
                    />
                  ) : (
                    <div className="h-full w-full bg-surface-alt" />
                  )}
                </div>
                <div className={styles.destBody}>
                  <div>
                    <h3 className={styles.destName}>{occasion.title}</h3>
                    <p className={styles.destDesc}>{occasion.description}</p>
                    {occasion.points && occasion.points.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-neutral-600">
                        {occasion.points.map((pt, i) => (
                          <li key={`${occasion.id}-pt-${i}`}>• {pt}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectOccasion(occasion.title)}
                    className={styles.destAction}
                    style={{ color: "#8a734c" }}
                  >
                    {t.occasionCtaLabel}
                    <ArrowRight size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ==================================================================
          03. REQUEST AN EVENT QUOTATION — PLAN YOUR SPECIAL DAY
          ================================================================== */}
      <section
        id="plan-special-day"
        ref={quoteSectionRef}
        data-no-reveal
        className={styles.inquirySection}
        aria-labelledby="plan-day-heading"
      >
        <div className={styles.container}>
          <h2 id="plan-day-heading" className={styles.sectionDisplay}>
            {t.planHeading}
          </h2>
          <p className={styles.sectionLead}>
            {t.planLead}
          </p>

          <div ref={quoteCardWrapRef}>
          {result ? (
            <div className={styles.inquiryCard}>
              <div className={styles.inquiryLeft}>
                <div>
                  <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                    {t.successRefLabel} {result.reference}
                  </h3>
                </div>
                <div className={styles.inquiryPhotoWrap}>
                  <Image
                    src={quoteCopy.cutout}
                    alt={selectedQuoteVehicle.name}
                    fill
                    sizes="(max-width: 1024px) 90vw, 440px"
                    className={styles.inquiryPhoto}
                  />
                </div>
                <div className={styles.quoteNotice}>
                  {t.successNotice}
                </div>
              </div>

              <div className={styles.inquiryRight}>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                  {t.successTitle}
                </h3>
                <p className="text-sm leading-relaxed text-neutral-600">
                  {t.successText}
                </p>

                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href={buildWhatsAppUrl(whatsappFallback, result.whatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t.whatsappButtonLabel}
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className={styles.inquiryCard} noValidate>
              {/* Left: Selected vehicle visual & specs */}
              <div className={styles.inquiryLeft}>
                <div>
                  <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                    {selectedQuoteVehicle.name}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-600">
                    {[...quoteCopy.specs, selectedQuoteVehicle.specs.driverOption]
                      .map((x) => (x ?? "").trim())
                      .filter(Boolean)
                      .join(" / ")}
                  </p>
                </div>

                <div className={styles.inquiryPhotoWrap}>
                  <Image
                    key={selectedQuoteVehicle.id}
                    src={quoteCopy.cutout}
                    alt={selectedQuoteVehicle.name}
                    fill
                    sizes="(max-width: 1024px) 90vw, 440px"
                    className={styles.inquiryPhoto}
                  />
                </div>

                <div className={styles.quoteNotice}>
                  {t.quoteNotice}
                </div>
              </div>

              {/* Right: Clean quotation form */}
              <div className={styles.inquiryRight}>
                <div>
                  <span className={styles.fieldLabel}>{t.vehicleLabel}</span>
                  <div className={styles.vehicleSelectGrid}>
                    {vehicles.map((v) => {
                      const active = v.id === selectedQuoteVehicle.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setVehicleId(v.id);
                            const idx = vehicles.findIndex((item) => item.id === v.id);
                            if (idx >= 0 && !isTransitioning) setActiveIndex(idx);
                          }}
                          className={`${styles.vehicleOption} ${
                            active ? styles.vehicleOptionActive : ""
                          }`}
                        >
                          <strong className="block text-xs font-bold text-neutral-900">
                            {v.name}
                          </strong>
                          <span className="block text-[11px] text-neutral-500">
                            {[v.specs.capacity, v.specs.color].map((x) => (x ?? "").trim()).filter(Boolean).join(" / ")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div>
                    <label htmlFor="ev-name" className={styles.fieldLabel}>
                      {t.nameLabel}
                    </label>
                    <input
                      ref={nameRef}
                      id="ev-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-phone" className={styles.fieldLabel}>
                      {t.phoneLabel}
                    </label>
                    <input
                      ref={phoneRef}
                      id="ev-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={t.phonePlaceholder}
                      className={styles.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="ev-email" className={styles.fieldLabel}>
                      {t.emailLabel}
                    </label>
                    <input
                      id="ev-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder={t.emailPlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-type" className={styles.fieldLabel}>
                      {t.eventTypeLabel}
                    </label>
                    <select
                      id="ev-type"
                      value={eventTypeValue}
                      onChange={(e) => setEventType(e.target.value)}
                      className={styles.input}
                    >
                      {eventTypeOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ev-date" className={styles.fieldLabel}>
                      {t.dateLabel}
                    </label>
                    <input
                      ref={eventDateRef}
                      id="ev-date"
                      type="date"
                      value={pickupDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => setPickupDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-duration" className={styles.fieldLabel}>
                      {t.durationLabel}
                    </label>
                    <select
                      id="ev-duration"
                      value={durationValue}
                      onChange={(e) => setDuration(e.target.value)}
                      className={styles.input}
                    >
                      {durationOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ev-venue" className={styles.fieldLabel}>
                      {t.venueLabel}
                    </label>
                    <input
                      ref={venueRef}
                      id="ev-venue"
                      type="text"
                      value={eventLocation}
                      onChange={(e) => setEventLocation(e.target.value)}
                      placeholder={t.venuePlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-pickup" className={styles.fieldLabel}>
                      {t.pickupLabel}
                    </label>
                    <input
                      ref={pickupRef}
                      id="ev-pickup"
                      type="text"
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      placeholder={t.pickupPlaceholder}
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fullSpan}>
                    <label htmlFor="ev-notes" className={styles.fieldLabel}>
                      {t.notesLabel}
                    </label>
                    <textarea
                      id="ev-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.notesPlaceholder}
                      className={`${styles.input} ${styles.textarea}`}
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`${styles.primaryBtn} w-full`}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t.submittingLabel}
                    </>
                  ) : (
                    <>
                      {t.submitLabel}
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
          </div>
        </div>
      </section>

      {/* ==================================================================
          04. FREQUENTLY ASKED QUESTIONS
          ================================================================== */}
      <section
        className={styles.faqSection}
        style={{ background: "#f6f0e6" }}
        aria-labelledby="events-faq-heading"
      >
        <div className={styles.container} style={{ maxWidth: 920 }}>
          <h2 id="events-faq-heading" className={styles.sectionDisplay}>
            {t.faqHeading}
          </h2>

          <div className={styles.faqList}>
            {faqs.map((item) => {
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
