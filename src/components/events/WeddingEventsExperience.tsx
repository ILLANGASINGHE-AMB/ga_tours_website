"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { useCutout, useSiteImage } from "@/components/SiteImagesProvider";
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

const DURATION_OPTIONS = [
  "4 Hours",
  "6 Hours",
  "8 Hours",
  "Full Day",
  "Multi-Day",
  "Not decided yet",
];

interface SubmittedResult {
  reference: string;
  whatsappMessage: string;
}

export function WeddingEventsExperience({
  service,
  vehicles,
  faqs,
  whatsappFallback,
}: {
  service?: ServiceContent;
  vehicles: Vehicle[];
  faqs: FAQItem[];
  whatsappFallback: string;
}) {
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
  const [eventType, setEventType] = useState<string>("Wedding Car Hire");
  const [pickupDate, setPickupDate] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [duration, setDuration] = useState("8 Hours");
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

  function getVehicleCopy(v: Vehicle): EventHeroCopy {
    const copy = EVENT_HERO_BY_SLUG[v.slug];
    const manufacturer = (v.manufacturer || v.name.trim().split(/\s+/)[0] || copy?.manufacturer || "GA TOURS").toUpperCase();
    const backdropWord = (v.backdropWord || v.shortName || v.name || copy?.backdropWord || "").toUpperCase();
    const liveSpecs = [v.specs.capacity, v.specs.transmission, v.specs.fuelType].filter(Boolean);
    return {
      manufacturer,
      backdropWord,
      headline: v.name || copy?.headline || "Arrive in Elegance.",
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
      setError("Please enter your full name and phone or WhatsApp number.");
      return;
    }

    setSubmitting(true);
    try {
      const reference = `GAT-EVT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const whatsappMessage = [
        `Hello GA Tours, I would like a wedding / event quotation.`,
        `Ref: ${reference}`,
        selectedQuoteVehicle?.name ? `Vehicle: ${selectedQuoteVehicle.name}` : "",
        `Occasion: ${eventType}`,
        pickupDate ? `Date: ${pickupDate}` : "",
        duration ? `Duration: ${duration}` : "",
        pickupLocation.trim() ? `Pickup: ${pickupLocation.trim()}` : "",
        eventLocation.trim() ? `Venue: ${eventLocation.trim()}` : "",
        `Name: ${customerName.trim()}`,
        `Phone: ${customerPhone.trim()}`,
        customerEmail.trim() ? `Email: ${customerEmail.trim()}` : "",
        notes.trim() ? `Notes: ${notes.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      setResult({ reference, whatsappMessage });
    } finally {
      setSubmitting(false);
    }
  }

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
        aria-label="GA Tours Weddings and Events Vehicle Showcase"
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
                aria-label="Previous event vehicle"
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
                aria-label="Next event vehicle"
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
              aria-label="Choose event vehicle"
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
              Request a Quote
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
                Every Special Occasion
              </h2>
            </div>
            <div className={styles.galleryControls}>
              <button
                type="button"
                onClick={() => scrollGallery("left")}
                aria-label="Scroll occasions left"
                className={styles.galleryArrowBtn}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollGallery("right")}
                aria-label="Scroll occasions right"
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
                    Inquire for this occasion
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
        className={styles.inquirySection}
        aria-labelledby="plan-day-heading"
      >
        <div className={styles.container}>
          <h2 id="plan-day-heading" className={styles.sectionDisplay}>
            Plan Your Special Day
          </h2>
          <p className={styles.sectionLead}>
            Tell us about your occasion, and we&apos;ll prepare a personalized
            transport quotation.
          </p>

          {result ? (
            <div className={styles.inquiryCard}>
              <div className={styles.inquiryLeft}>
                <div>
                  <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                    Reference {result.reference}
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
                  Your quotation message is ready. Send it via WhatsApp below to
                  receive a tailored quote from our team.
                </div>
              </div>

              <div className={styles.inquiryRight}>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="font-serif text-2xl font-extrabold uppercase text-neutral-900">
                  Your quotation request is ready
                </h3>
                <p className="text-sm leading-relaxed text-neutral-600">
                  Open WhatsApp with your prefilled event schedule so our team can
                  share a tailored quotation for your occasion.
                </p>

                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href={buildWhatsAppUrl(whatsappFallback, result.whatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Continue on WhatsApp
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
                    {quoteCopy.specs.join(" / ")} /{" "}
                    {selectedQuoteVehicle.specs.driverOption}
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
                  Quotations are tailored to your ceremony timing, venue route,
                  waiting hours, and optional ribbon presentation.
                </div>
              </div>

              {/* Right: Clean quotation form */}
              <div className={styles.inquiryRight}>
                <div>
                  <span className={styles.fieldLabel}>Preferred Vehicle</span>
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
                            {v.specs.capacity} / {v.specs.color}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div>
                    <label htmlFor="ev-name" className={styles.fieldLabel}>
                      Full Name *
                    </label>
                    <input
                      ref={nameRef}
                      id="ev-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your full name"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-phone" className={styles.fieldLabel}>
                      Phone / WhatsApp *
                    </label>
                    <input
                      ref={phoneRef}
                      id="ev-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+94 7X XXX XXXX"
                      className={styles.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="ev-email" className={styles.fieldLabel}>
                      Email Address
                    </label>
                    <input
                      id="ev-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-type" className={styles.fieldLabel}>
                      Event Type
                    </label>
                    <select
                      id="ev-type"
                      value={eventType}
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
                      Event Date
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
                      Required Duration
                    </label>
                    <select
                      id="ev-duration"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className={styles.input}
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ev-venue" className={styles.fieldLabel}>
                      Event Venue
                    </label>
                    <input
                      ref={venueRef}
                      id="ev-venue"
                      type="text"
                      value={eventLocation}
                      onChange={(e) => setEventLocation(e.target.value)}
                      placeholder="Hotel, hall, or ceremony venue"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-pickup" className={styles.fieldLabel}>
                      Pickup Location
                    </label>
                    <input
                      ref={pickupRef}
                      id="ev-pickup"
                      type="text"
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      placeholder="Residence, dressing venue, or hotel"
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fullSpan}>
                    <label htmlFor="ev-notes" className={styles.fieldLabel}>
                      Special Arrangements &amp; Ribbon Styling
                    </label>
                    <textarea
                      id="ev-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Preferred ribbon color, photography stops, multiple pickups..."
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
                      Sending Request...
                    </>
                  ) : (
                    <>
                      Request a Quotation
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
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
            Frequently Asked Questions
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
