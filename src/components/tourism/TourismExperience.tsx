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
import type { DestinationEntry, FAQItem, ServiceContent, TourismCard, Vehicle } from "@/types/cms";
import { buildWhatsAppUrl } from "@/lib/utils";
import { DEFAULT_TOURISM_PAGE, type TourismPageContent } from "@/lib/tourismPage";
import { useCutout } from "@/components/SiteImagesProvider";
import {
  blurActiveFormField,
  captureFormScrollSnapshot,
  isMobileOrTouchViewport,
  stabilizeFormStepScroll,
  type StepScrollSnapshot,
} from "@/lib/formScroll";
import styles from "./Tourism.module.css";

interface HeroVehicleCopy {
  manufacturer: string;
  backdropWord: string;
  headline: string;
  description: string;
  cutout: string;
}

const HERO_COPY_BY_SLUG: Record<string, HeroVehicleCopy> = {
  "toyota-hiace": {
    manufacturer: "TOYOTA",
    backdropWord: "HIACE",
    headline: "Explore Sri Lanka Together",
    description:
      "Comfortable private transport for families, groups and island-wide adventures.",
    cutout: "",
  },
  "toyota-aqua": {
    manufacturer: "TOYOTA",
    backdropWord: "AQUA",
    headline: "Discover Sri Lanka in Comfort",
    description:
      "Efficient and comfortable private transport for couples, small groups and airport transfers.",
    cutout: "",
  },
};

/** Join only the specs that are filled in, so blank ones never leave stray separators. */
function joinSpecs(...parts: (string | undefined)[]): string[] {
  return parts.map((p) => (p ?? "").trim()).filter(Boolean);
}

const FALLBACK_TRIP_TYPES = [
  "Airport Transfer",
  "Hotel Transfer",
  "Private Day Tour",
  "Family Trip",
  "Multi-Day Tour",
  "Island-Wide Transport",
];

interface SubmittedResult {
  reference: string;
  whatsappMessage: string;
}

export function TourismExperience({
  service,
  vehicles,
  tourismCards,
  destinations,
  faqs,
  whatsappFallback,
  content: pageContent,
}: {
  service?: ServiceContent;
  vehicles: Vehicle[];
  tourismCards: TourismCard[];
  destinations: DestinationEntry[];
  faqs: FAQItem[];
  whatsappFallback: string;
  content?: TourismPageContent;
}) {
  const t = pageContent ?? DEFAULT_TOURISM_PAGE;
  const cutout = useCutout();
  const tripTypeOptions = useMemo(() => {
    const names = tourismCards.map((c) => (c.tripType || c.title).trim()).filter(Boolean);
    return names.length > 0 ? Array.from(new Set(names)) : FALLBACK_TRIP_TYPES;
  }, [tourismCards]);
  // Preload both vehicle cutouts
  useEffect(() => {
    vehicles.forEach((v) => {
      const src = v.cutoutImage || cutout(v.slug, v.image);
      const img = new window.Image();
      img.src = src;
    });
  }, [vehicles, cutout]);

  // Sequential non-overlapping carousel state (matches Rent a Car)
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "exiting" | "entering">("idle");
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [hasSwitched, setHasSwitched] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = phase !== "idle";

  // Destination rail ref
  const galleryRailRef = useRef<HTMLDivElement>(null);

  // Inquiry section & field refs for smart focus
  const inquirySectionRef = useRef<HTMLElement>(null);
  const inquiryCardWrapRef = useRef<HTMLDivElement>(null);
  const scrollSnapshotRef = useRef<StepScrollSnapshot | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const pickupRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const travelDateRef = useRef<HTMLInputElement>(null);

  // Tourism inquiry form state (preserves all existing fields & validation)
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || "");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [tripType, setTripType] = useState("Multi-Day Tour");
  const [passengerCount, setPassengerCount] = useState("4");
  const [pickupLocation, setPickupLocation] = useState("");
  const [destination, setDestination] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmittedResult | null>(null);

  // FAQ state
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
  const selectedInquiryVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || vehicles[0],
    [vehicles, vehicleId]
  );

  function getVehicleCopy(v: Vehicle): HeroVehicleCopy {
    const copy = HERO_COPY_BY_SLUG[v.slug];
    const manufacturer = (v.manufacturer || v.name.trim().split(/\s+/)[0] || copy?.manufacturer || "GA TOURS").toUpperCase();
    const backdropWord = (v.backdropWord || v.shortName || v.name || copy?.backdropWord || "").toUpperCase();
    return {
      manufacturer,
      backdropWord,
      headline: v.heroHeadline || v.name || copy?.headline || "Explore Sri Lanka",
      description: v.tagline || copy?.description || "",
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

  function focusFirstIncompleteField(overrideDestination?: string) {
    if (isMobileOrTouchViewport()) return;
    setTimeout(() => {
      const currentDest = overrideDestination ?? destination;
      if (!customerName.trim()) {
        nameRef.current?.focus({ preventScroll: true });
      } else if (!customerPhone.trim()) {
        phoneRef.current?.focus({ preventScroll: true });
      } else if (!pickupLocation.trim()) {
        pickupRef.current?.focus({ preventScroll: true });
      } else if (!currentDest.trim()) {
        destinationRef.current?.focus({ preventScroll: true });
      } else if (!pickupDate) {
        travelDateRef.current?.focus({ preventScroll: true });
      } else {
        nameRef.current?.focus({ preventScroll: true });
      }
    }, 450);
  }

  function handlePlanJourneyFromHero() {
    if (activeVehicle) {
      setVehicleId(activeVehicle.id);
    }
    inquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField();
  }

  function handleSelectService(nextTripType: string) {
    setTripType(nextTripType);
    inquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField();
  }

  function handleSelectDestination(routeLabel: string) {
    setDestination(routeLabel);
    inquirySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    focusFirstIncompleteField(routeLabel);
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
      const reference = `${t.referencePrefix.trim() || "GAT-TUR"}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const whatsappMessage = [
        t.whatsappGreeting,
        `${t.msgReferenceLabel}: ${reference}`,
        selectedInquiryVehicle?.name ? `${t.msgVehicleLabel}: ${selectedInquiryVehicle.name}` : "",
        `${t.msgTripTypeLabel}: ${tripType}`,
        passengerCount ? `${t.msgPassengersLabel}: ${passengerCount}` : "",
        pickupLocation.trim() ? `${t.msgPickupLabel}: ${pickupLocation.trim()}` : "",
        destination.trim() ? `${t.msgDestinationLabel}: ${destination.trim()}` : "",
        pickupDate ? `${t.msgStartDateLabel}: ${pickupDate}` : "",
        returnDate ? `${t.msgEndDateLabel}: ${returnDate}` : "",
        `${t.msgNameLabel}: ${customerName.trim()}`,
        `${t.msgPhoneLabel}: ${customerPhone.trim()}`,
        customerEmail.trim() ? `${t.msgEmailLabel}: ${customerEmail.trim()}` : "",
        notes.trim() ? `${t.msgNotesLabel}: ${notes.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      blurActiveFormField();
      scrollSnapshotRef.current = captureFormScrollSnapshot(inquiryCardWrapRef.current);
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
    return stabilizeFormStepScroll(inquiryCardWrapRef.current, snapshot);
  }, [result]);

  if (!activeVehicle) return null;
  const heroCopy = getVehicleCopy(activeVehicle);
  const inquiryCopy = getVehicleCopy(selectedInquiryVehicle);

  return (
    <div className={styles.pageRoot}>
      {/* ==================================================================
          01. PREMIUM TOURISM HERO SHOWCASE
          ================================================================== */}
      <section
        className={styles.showroom}
        aria-label={t.ariaShowcase}
        tabIndex={0}
        onKeyDown={handleShowroomKeyDown}
      >
        <div className={`${styles.container} ${styles.showroomInner}`}>
          <p className={styles.brandEyebrow}>
            <span>{heroCopy.manufacturer}</span>
          </p>

          <div
            className={styles.stageWrap}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.backdropTitleWrap} aria-hidden="true">
              <h1 key={heroCopy.backdropWord} className={styles.backdropTitle}>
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
                {joinSpecs(
                  activeVehicle.specs.capacity,
                  activeVehicle.specs.transmission,
                  activeVehicle.specs.fuelType,
                  activeVehicle.specs.driverOption
                ).map((spec, i) => (
                  <span key={`${spec}-${i}`} className="contents">
                    {i > 0 && <span aria-hidden="true">/</span>}
                    <span>{spec}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.showroomActions}>
            <button
              type="button"
              onClick={handlePlanJourneyFromHero}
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
          02. TOURISM SERVICES — YOUR JOURNEY, YOUR WAY
          ================================================================== */}
      {tourismCards.length > 0 && (
        <section
          className={styles.servicesSection}
          aria-labelledby="tourism-services-heading"
        >
          <div className={styles.container}>
            <h2 id="tourism-services-heading" className={styles.sectionDisplay}>
              {t.servicesHeading}
            </h2>

            <div className={styles.servicesGrid}>
              {tourismCards.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => handleSelectService(svc.tripType || svc.title)}
                  className={styles.serviceItem}
                >
                  <div className={styles.servicePhotoWrap}>
                    {svc.image ? (
                      <Image
                        src={svc.image}
                        alt={svc.title}
                        fill
                        sizes="(max-width: 767px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className={styles.servicePhoto}
                      />
                    ) : (
                      <div className="h-full w-full bg-surface-alt" />
                    )}
                  </div>
                  <div className={styles.serviceTitleRow}>
                    <h3 className={styles.serviceTitle}>{svc.title}</h3>
                    <ArrowRight size={16} className={styles.serviceArrow} />
                  </div>
                  <p className={styles.serviceDesc}>{svc.description}</p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================
          02B. CUSTOM SERVICE SECTIONS (EDITABLE IN ADMIN -> SERVICES)
          ================================================================== */}
      {service?.sections && service.sections.length > 0 && (
        <section className={styles.servicesSection} aria-label={t.ariaHighlights}>
          <div className={styles.container}>
            <div className={styles.servicesGrid}>
              {service.sections.map((sec) => (
                <article key={sec.id} className="overflow-hidden rounded-2xl border border-black/10 bg-white/80 p-5 text-left">
                  {sec.image && (
                    <div className="relative mb-4 aspect-[16/10] w-full overflow-hidden rounded-xl bg-neutral-100">
                      <img src={sec.image} alt={sec.title} className="h-full w-full object-cover" loading="lazy" />
                    </div>
                  )}
                  <h3 className={styles.serviceTitle}>{sec.title}</h3>
                  {sec.description && <p className={styles.serviceDesc}>{sec.description}</p>}
                  {sec.points && sec.points.length > 0 && (
                    <ul className="mt-3 space-y-1.5 text-xs text-neutral-700">
                      {sec.points.map((pt, i) => (
                        <li key={`${sec.id}-${i}`} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================
          03. EXPLORE SRI LANKA — HORIZONTAL DESTINATION GALLERY
          ================================================================== */}
      {destinations.length > 0 && (
        <section
          className={styles.destinationsSection}
          aria-labelledby="explore-sri-lanka-heading"
        >
          <div className={styles.container}>
            <div className={styles.destinationsHeader}>
              <div>
                <h2
                  id="explore-sri-lanka-heading"
                  className={styles.sectionDisplay}
                >
                  {t.destinationsHeading}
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
            {destinations.map((dest) => {
              const photo = dest.image || dest.heroImage || "";
              const routeLabel = dest.area ? `${dest.name} (${dest.area})` : dest.name;
              return (
                <article key={dest.slug} className={styles.destCard}>
                  <div className={styles.destImageWrap}>
                    {photo ? (
                      <Image
                        src={photo}
                        alt={dest.name}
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
                      <h3 className={styles.destName}>{dest.name}</h3>
                      <p className={styles.destDesc}>{dest.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectDestination(routeLabel)}
                      className={styles.destAction}
                    >
                      {t.destinationCtaLabel}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================================================================
          04. PLAN YOUR PRIVATE JOURNEY
          ================================================================== */}
      <section
        id="plan-journey"
        ref={inquirySectionRef}
        data-no-reveal
        className={styles.inquirySection}
        aria-labelledby="plan-journey-heading"
      >
        <div className={styles.container}>
          <h2 id="plan-journey-heading" className={styles.sectionDisplay}>
            {t.inquiryHeading}
          </h2>

          <div ref={inquiryCardWrapRef}>
          {result ? (
            <div className={styles.inquiryCard}>
              <div className={styles.inquiryLeft}>
                <div>
                  <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                    {t.referenceLabel} {result.reference}
                  </h3>
                </div>
                <div className={styles.inquiryPhotoWrap}>
                  <Image
                    src={inquiryCopy.cutout}
                    alt={selectedInquiryVehicle.name}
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
                    {selectedInquiryVehicle.name}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-600">
                    {joinSpecs(
                      selectedInquiryVehicle.specs.capacity,
                      selectedInquiryVehicle.specs.transmission,
                      selectedInquiryVehicle.specs.fuelType
                    ).join(" / ")}
                  </p>
                </div>

                <div className={styles.inquiryPhotoWrap}>
                  <Image
                    key={selectedInquiryVehicle.id}
                    src={inquiryCopy.cutout}
                    alt={selectedInquiryVehicle.name}
                    fill
                    sizes="(max-width: 1024px) 90vw, 440px"
                    className={styles.inquiryPhoto}
                  />
                </div>

                <div className={styles.quoteNotice}>
                  <strong>{t.quoteNoticeTitle}</strong> {t.quoteNoticeText}
                </div>
              </div>

              {/* Right: Clean spacious inquiry form */}
              <div className={styles.inquiryRight}>
                <div>
                  <span className={styles.fieldLabel}>{t.vehicleLabel}</span>
                  <div className={styles.vehicleSelectGrid}>
                    {vehicles.map((v) => {
                      const active = v.id === selectedInquiryVehicle.id;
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
                            {joinSpecs(v.specs.capacity, v.specs.driverOption).join(" / ")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div>
                    <label htmlFor="tour-name" className={styles.fieldLabel}>
                      {t.nameLabel}
                    </label>
                    <input
                      ref={nameRef}
                      id="tour-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-phone" className={styles.fieldLabel}>
                      {t.phoneLabel}
                    </label>
                    <input
                      ref={phoneRef}
                      id="tour-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={t.phonePlaceholder}
                      className={styles.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="tour-email" className={styles.fieldLabel}>
                      {t.emailLabel}
                    </label>
                    <input
                      id="tour-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder={t.emailPlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-type" className={styles.fieldLabel}>
                      {t.tripTypeLabel}
                    </label>
                    <select
                      id="tour-type"
                      value={tripType}
                      onChange={(e) => setTripType(e.target.value)}
                      className={styles.input}
                    >
                      {tripTypeOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tour-pax" className={styles.fieldLabel}>
                      {t.passengersLabel}
                    </label>
                    <input
                      id="tour-pax"
                      type="text"
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(e.target.value)}
                      placeholder={t.passengersPlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-pickup" className={styles.fieldLabel}>
                      {t.pickupLabel}
                    </label>
                    <input
                      ref={pickupRef}
                      id="tour-pickup"
                      type="text"
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      placeholder={t.pickupPlaceholder}
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fullSpan}>
                    <label htmlFor="tour-dest" className={styles.fieldLabel}>
                      {t.routeLabel}
                    </label>
                    <input
                      ref={destinationRef}
                      id="tour-dest"
                      type="text"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder={t.routePlaceholder}
                      className={styles.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="tour-date" className={styles.fieldLabel}>
                      {t.travelDateLabel}
                    </label>
                    <input
                      ref={travelDateRef}
                      id="tour-date"
                      type="date"
                      value={pickupDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => setPickupDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="tour-return" className={styles.fieldLabel}>
                      {t.returnDateLabel}
                    </label>
                    <input
                      id="tour-return"
                      type="date"
                      value={returnDate}
                      min={pickupDate || new Date().toISOString().split("T")[0]}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fullSpan}>
                    <label htmlFor="tour-notes" className={styles.fieldLabel}>
                      {t.notesLabel}
                    </label>
                    <textarea
                      id="tour-notes"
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
          05. FREQUENTLY ASKED QUESTIONS
          ================================================================== */}
      <section className={styles.faqSection} aria-labelledby="tourism-faq-heading">
        <div className={styles.container} style={{ maxWidth: 920 }}>
          <h2 id="tourism-faq-heading" className={styles.sectionDisplay}>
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
