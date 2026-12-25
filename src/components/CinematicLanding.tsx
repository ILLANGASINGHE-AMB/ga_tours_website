"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MapPin, ChevronRight, Heart, Minus, Plus, Compass, MessageCircle, Check } from "lucide-react";
import type { DestinationEntry, HomeHeroContent, NavContent } from "@/types/cms";
import type { HeroStatItem } from "@/lib/heroStats";
import { buildDestinationWhatsAppUrl } from "@/lib/destinationWhatsApp";
import { getDestinationPhotos } from "./DestinationPhotoGallery";
import { Header } from "./Header";
import { HeroStatsBar } from "./HeroStatsBar";
import { MobileHero } from "./MobileHero";
import "./cinematic.css";

export interface HeroSlide {
  title: string;
  mobileTitle: string;
  lines: string[];
  subtitle: string;
  description: string;
  image: string;
  mobileImage: string;
  position: string;
  href: string;
  ctaLabel: string;
}

function shuffleExcept(exclude: number, count: number): number[] {
  const pool = Array.from({ length: count }, (_, i) => i).filter(i => i !== exclude);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

const keyOf = (date: Date) => [date.getFullYear(), date.getMonth()+1, date.getDate()].map(n => String(n).padStart(2,"0")).join("-");
const dateOf = (key: string) => new Date(key + "T12:00:00");
const shortDate = (key: string) => key ? dateOf(key).toLocaleDateString("en-US", {month:"short",day:"numeric"}) : "Add date";
const ease = (t: number) => t < .5 ? 4*t**3 : 1-(-2*t+2)**3/2;

function Stepper({ label, value, min = 0, max = 20, change }: {
  label: string; value: number; min?: number; max?: number; change: (n: number) => void;
}) {
  return <div className="ga-stepper">
    <button type="button" aria-label={"Remove " + label} disabled={value <= min} onClick={() => change(value-1)}><Minus /></button>
    <output aria-label={label}>{value}</output>
    <button type="button" aria-label={"Add " + label} disabled={value >= max} onClick={() => change(value+1)}><Plus /></button>
  </div>;
}

export function CinematicLanding({ nav, services, heroData, destinations: destinationList, whatsappNumber = "", exploreHeading, viewAllLabel, afterHero, beforeDestinations, feedback, footer, children: siteContent }: {
  nav: NavContent;
  services?: { label: string; href: string }[];
  heroData: HomeHeroContent;
  destinations: DestinationEntry[];
  whatsappNumber?: string;
  exploreHeading: string;
  viewAllLabel: string;
  afterHero: ReactNode;
  beforeDestinations?: ReactNode;
  feedback?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const slides = useMemo<HeroSlide[]>(
    () => heroData.slides.map(s => ({ title: s.lines.join(" "), mobileTitle: s.mobileTitle || s.lines.join(" "), lines: s.lines, subtitle: s.subtitle, description: s.description, image: s.image, mobileImage: s.mobileImage || s.image, position: s.position, href: "/", ctaLabel: "" })),
    [heroData.slides],
  );
  const statItems = useMemo<HeroStatItem[]>(
    () => heroData.stats.map((s, i) => ({ id: "stat-" + i, target: s.target, decimals: s.decimals, useGrouping: s.useGrouping, suffix: s.suffix, caption: s.caption })),
    [heroData.stats],
  );
  const entries = destinationList.map((d, id) => ({ ...d, id }));
  const [active, setActive] = useState(0);
  const [titleIndex, setTitleIndex] = useState(0);
  const [caption, setCaption] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [solid, setSolid] = useState(false);
  const [filter, setFilter] = useState<number | null>(null);
  const [likes, setLikes] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [flying, setFlying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [passengers, setPassengers] = useState(1);
  const [prepared, setPrepared] = useState(false);
  const [todayKey, setTodayKey] = useState("");
  const [displayDates, setDisplayDates] = useState<{ pickup: string; ret: string }>({
    pickup: "",
    ret: "",
  });
  const detail = selected === null ? null : entries[selected];

  useEffect(() => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setDate(end.getDate() + 5);
    setTodayKey(keyOf(now));
    setDisplayDates({ pickup: keyOf(start), ret: keyOf(end) });
  }, []);

  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const destinationGrid = useRef<HTMLElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const mist = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const photos = useRef<(HTMLImageElement | null)[]>([]);
  const current = useRef(0);
  const queue = useRef<number[]>([]);
  const last = useRef(0);
  const wipe = useRef<{from:number; to:number; start:number; started:boolean; captionShown:boolean} | null>(null);
  const pending = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const mainPhoto = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const crumb = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const wakeRef = useRef<(() => void) | null>(null);

  function go(index: number) {
    const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
    if (isMobile) {
      if (current.current === index) return;
      queue.current = queue.current.filter(item => item !== index);
      current.current = index;
      last.current = performance.now();
      setActive(index);
      setTitleIndex(index);
      setCaption(index);
      return;
    }
    if (wipe.current) { pending.current = index; return; }
    if (current.current === index) return;
    queue.current = queue.current.filter(item => item !== index);
    wipe.current = { from:current.current, to:index, start:performance.now(), started:false, captionShown:false };
    current.current = index;
    setActive(index);
    setCaption(-1);
    wakeRef.current?.();
  }

  function pickNextRandom(): number {
    if (queue.current.length === 0) {
      queue.current = shuffleExcept(current.current, slides.length);
    }
    const next = queue.current.shift()!;
    return next === current.current ? pickNextRandom() : next;
  }

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const mobileMedia = matchMedia("(max-width: 767px)");
    let frame = 0;
    let mobileTimer: ReturnType<typeof setInterval> | undefined;
    let x = 0;
    let y = 0;
    let scrollDirty = true;
    let navSolid = false;
    last.current = performance.now();
    const params = new URLSearchParams(location.search);
    root.current?.classList.toggle("ga-record", params.has("rec"));

    function scheduleFrame() {
      if (!frame) {
        frame = requestAnimationFrame(animate);
      }
    }
    wakeRef.current = scheduleFrame;

    function queueScroll() {
      scrollDirty = true;
      scheduleFrame();
    }
    function applyScroll() {
      const nextSolid = scrollY > innerHeight * .3;
      if (nextSolid !== navSolid) {
        navSolid = nextSolid;
        setSolid(nextSolid);
      }
      if (mobileMedia.matches) return;
      const distance = reduced.matches ? 0 : Math.min(scrollY, innerHeight);
      hero.current?.style.setProperty("--scroll", distance + "px");
      hero.current?.style.setProperty("--progress", String(distance/innerHeight));
    }
    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      x = event.clientX/innerWidth-.5;
      y = event.clientY/innerHeight-.5;
      if (!cursor.current) return;
      const target = event.target as Element | null;
      const inCinematic = Boolean(target?.closest(".ga-cinematic"));
      if (!inCinematic) {
        cursor.current.classList.remove("is-visible", "is-hover", "is-pressed");
        return;
      }
      cursor.current.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
      cursor.current.classList.add("is-visible");
      cursor.current.classList.toggle("is-hover", Boolean(target?.closest("a,button")));
    }
    const press = (event: PointerEvent) => {
      if ((event.target as Element | null)?.closest(".ga-cinematic")) {
        cursor.current?.classList.add("is-pressed");
      }
    };
    const release = () => cursor.current?.classList.remove("is-pressed");
    const leave = () => cursor.current?.classList.remove("is-visible","is-pressed");

    function syncMobileTimer() {
      if (mobileTimer) {
        clearInterval(mobileTimer);
        mobileTimer = undefined;
      }
      if (mobileMedia.matches && !reduced.matches && slides.length > 1) {
        mobileTimer = setInterval(() => {
          if (document.hidden || document.body.classList.contains("ga-splash-active") || panel.current || scrollY > innerHeight * 0.9) return;
          const next = pickNextRandom();
          current.current = next;
          last.current = performance.now();
          setActive(next);
          setTitleIndex(next);
          setCaption(next);
        }, 5200);
      }
    }

    function animate(now: number) {
      frame = 0;
      if (scrollDirty) {
        scrollDirty = false;
        applyScroll();
      }
      if (mobileMedia.matches) return;
      const job = wipe.current;
      if (job) {
        const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now-job.start)/1250));
        const p = ease(t);
        const incoming = layers.current[job.to];
        const outgoing = layers.current[job.from];
        if (incoming && outgoing) {
          incoming.style.maskImage = `linear-gradient(to left,#000 ${p*135-35}%,#0009 ${p*135-17.5}%,transparent ${p*135}%)`;
          if (!job.started) {
            incoming.style.visibility = "visible";
            incoming.style.zIndex = "2";
            outgoing.style.zIndex = "1";
            job.started = true;
          }
          const incomingPhoto = photos.current[job.to];
          const outgoingPhoto = photos.current[job.from];
          if (incomingPhoto) incomingPhoto.style.transform = `translate3d(${2*(1-p)}%,0,0) scale(${1.12-.08*p})`;
          if (outgoingPhoto) outgoingPhoto.style.transform = `translate3d(${-2*p}%,0,0) scale(${1.04+.05*p})`;
          if (mist.current) {
            mist.current.style.transform = `translate3d(calc(${117.5 - 135 * p}vw - 50%),0,0)`;
            mist.current.style.opacity = String(.95*Math.sin(Math.PI*t));
          }
          if (t >= .52 && !job.captionShown) {
            job.captionShown = true;
            setTitleIndex(job.to);
            setCaption(job.to);
          }
          if (t === 1) {
            outgoing.style.visibility = "hidden";
            last.current = job.start;
            wipe.current = null;
            const next = pending.current;
            pending.current = null;
            if (next !== null) go(next);
          }
        }
        scheduleFrame();
      } else if (!reduced.matches && !document.hidden && !panel.current && scrollY < innerHeight*.86) {
        if (document.body.classList.contains("ga-splash-active")) {
          last.current = now;
          scheduleFrame();
          return;
        }
        const age = (now-last.current)/1000;
        const picture = photos.current[current.current];
        if (picture) picture.style.transform = `translate3d(${x*1.2}%,${y}%,0) scale(${1.04+.0035*Math.min(age,12)})`;
        if (age >= 5.2 && slides.length > 1) go(pickNextRandom());
        scheduleFrame();
      }
    }

    const onVisibilityOrMode = () => {
      setIsMobileViewport(mobileMedia.matches);
      syncMobileTimer();
      if (!document.hidden && !mobileMedia.matches) {
        last.current = performance.now();
        scheduleFrame();
      }
    };

    setIsMobileViewport(mobileMedia.matches);
    syncMobileTimer();
    scheduleFrame();
    window.addEventListener("scroll", queueScroll, { passive:true });
    window.addEventListener("resize", queueScroll);
    reduced.addEventListener("change", onVisibilityOrMode);
    mobileMedia.addEventListener("change", onVisibilityOrMode);
    document.addEventListener("visibilitychange", onVisibilityOrMode);
    window.addEventListener("pointermove",move);
    window.addEventListener("pointerdown",press);
    window.addEventListener("pointerup",release);
    window.addEventListener("pointercancel",leave);
    document.documentElement.addEventListener("pointerleave",leave);
    return () => {
      wakeRef.current = null;
      cancelAnimationFrame(frame);
      if (mobileTimer) clearInterval(mobileTimer);
      clearTimeout(timer.current);
      window.removeEventListener("scroll", queueScroll);
      window.removeEventListener("resize", queueScroll);
      reduced.removeEventListener("change", onVisibilityOrMode);
      mobileMedia.removeEventListener("change", onVisibilityOrMode);
      document.removeEventListener("visibilitychange", onVisibilityOrMode);
      window.removeEventListener("pointermove",move);
      window.removeEventListener("pointerdown",press);
      window.removeEventListener("pointerup",release);
      window.removeEventListener("pointercancel",leave);
      document.documentElement.removeEventListener("pointerleave",leave);
    };
  }, [slides.length]);

  useEffect(() => {
    if (isMobileViewport) return;
    const activeIdx = current.current;
    layers.current.forEach((layer, idx) => {
      if (!layer) return;
      layer.style.visibility = idx === activeIdx ? "visible" : "hidden";
      layer.style.zIndex = idx === activeIdx ? "2" : "1";
      layer.style.maskImage = "";
    });
  }, [isMobileViewport]);

  useEffect(() => {
    const observer = new IntersectionObserver(items => {
      items.forEach(({target,isIntersecting}) => {
        if (!isIntersecting) return;
        target.classList.add("is-revealed");
        observer.unobserve(target);
      });
    }, { threshold:.08 });
    destinationGrid.current?.querySelectorAll(".ga-section-heading, .ga-card").forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [filter]);

  useEffect(() => {
    if (selected === null || !panel.current) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current.scrollTop = 0;
    crumb.current?.focus({preventScroll:true});
    return () => { document.body.style.overflow = previousOverflow; };
  }, [selected]);

  useEffect(() => {
    if (selected === null || !origin.current || !flight.current || !mainPhoto.current) return;
    const fromRect = origin.current;
    const toRect = mainPhoto.current.getBoundingClientRect();
    origin.current = null;

    const flightEl = flight.current;
    flightEl.style.top = `${toRect.top}px`;
    flightEl.style.left = `${toRect.left}px`;
    flightEl.style.width = `${toRect.width}px`;
    flightEl.style.height = `${toRect.height}px`;

    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;
    const sx = toRect.width > 0 ? fromRect.width / toRect.width : 1;
    const sy = toRect.height > 0 ? fromRect.height / toRect.height : 1;

    const animation = flightEl.animate(
      [
        {
          transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
          borderRadius: "12px",
        },
        {
          transform: "translate3d(0, 0, 0) scale(1, 1)",
          borderRadius: "10px",
        },
      ],
      { duration: 780, easing: "cubic-bezier(.65,0,.35,1)", fill: "both" }
    );
    animation.onfinish = () => setFlying(false);
    return () => animation.cancel();
  }, [selected]);

  function showDestinations(next: number | null) {
    setFilter(next);
    destinationGrid.current?.scrollIntoView({behavior:"smooth"});
  }
  function openDetail(id: number, triggerEl: HTMLElement) {
    if (closing) return;
    if (!detail) trigger.current = triggerEl;
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    origin.current = motion ? triggerEl.getBoundingClientRect() : null;
    setFlying(motion);
    setSelected(id);
    setPhotoIndex(0);
    setPassengers(1);
    setPrepared(false);
  }
  function closeDetail(after?: () => void) {
    if (!detail || closing) return;
    setClosing(true);
    setFlying(false);
    timer.current = setTimeout(() => {
      setSelected(null);
      setClosing(false);
      last.current = performance.now();
      requestAnimationFrame(() => {
        if (after) after();
        else trigger.current?.focus({preventScroll:true});
      });
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550);
  }
  const displayPickup = displayDates.pickup;
  const displayReturn = displayDates.ret;
  const detailWhatsAppUrl = detail
    ? buildDestinationWhatsAppUrl(whatsappNumber, detail, {
        travelDate: displayPickup,
        returnDate: displayReturn,
        passengers,
      })
    : "";

  function heart(id: number) {
    return <button type="button" className="ga-heart" aria-label={"Save " + entries[id].name}
      aria-pressed={likes.includes(id)} onClick={() => setLikes(items => items.includes(id) ? items.filter(item => item !== id) : [...items,id])}><Heart /></button>;
  }
  function card(entry: typeof entries[number], index: number, similar = false) {
    return <article key={entry.id} className={"ga-card" + (similar ? " is-revealed" : "")}
      style={{"--i":index%4,"--small-i":index%2} as CSSProperties}>
      <Link
        href={`/destinations/${entry.slug}`}
        className="ga-card-link"
        aria-label={"View " + entry.name}
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          openDetail(entry.id, event.currentTarget);
        }}
      >
        {entry.image ? (
          <img src={entry.image} alt={`${entry.name}, ${entry.area} — Sri Lanka private tour destination`} loading="lazy" />
        ) : (
          <div className="h-full w-full bg-surface-alt" />
        )}
        <span className="ga-price">Explore</span>
        <span className="ga-card-copy"><span className="ga-card-title">{entry.name}</span>
          <span className="ga-location"><MapPin />{entry.area}</span>
        </span>
      </Link>{heart(entry.id)}
    </article>;
  }


  const gallery = detail
    ? getDestinationPhotos(detail).map((src, idx) => ({
        src,
        label: `Photo ${idx + 1}`,
      }))
    : [];
  const activePhoto = gallery[photoIndex] || gallery[0] || null;

  return <><div className="ga-cinematic" ref={root} onKeyDown={event => {
    if (event.key !== "Escape") return;
    closeDetail();
  }}>
    <div className="ga-cursor" ref={cursor} aria-hidden="true" />
    <Header nav={nav} services={services} inquireLabel={heroData.inquireLabel} solid={solid || !!detail}
      onHome={() => {
        if (detail) closeDetail();
        else window.scrollTo({top:0,behavior:"smooth"});
      }}
    />

    <div inert={!!detail}>
      {isMobileViewport ? (
        <div className="ga-mobile-hero-wrap">
          <MobileHero slides={slides} stats={statItems} active={active} onSelect={go} />
        </div>
      ) : (
        <section className="ga-hero ga-hero--desktop" ref={hero} aria-label="GA Tours services and fleet">
          <div className="ga-cinema">
            <div className="ga-slides">{slides.map((slide,index) =>
              <div key={index} className="ga-slide" ref={node => { layers.current[index] = node; }} aria-hidden={index !== active}>
                <img className="ga-slide-ambient" src={slide.image} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                <img className="ga-slide-photo" src={slide.image} alt={`${slide.mobileTitle || slide.title} — GA Tours Car Rental, Tours & Vehicle Hire Sri Lanka`} style={{objectPosition:"center "+slide.position}}
                  ref={node => { photos.current[index] = node; }} loading={index === 0 ? "eager" : "lazy"} decoding={index === 0 ? "sync" : "async"} fetchPriority={index === 0 ? "high" : "low"} />
                <div className="ga-tint" />
              </div>)}</div>
            <div className="ga-hero-titles">{slides.map((slide,index) => {
              const inner = (
                <>
                  {slide.lines.map((line,lineIndex) =>
                    <span className="ga-title-line" key={lineIndex}>
                      <span className="ga-word-mask">
                        <span style={{"--word":lineIndex*2} as CSSProperties}>{line}</span>
                      </span>
                      {lineIndex < slide.lines.length - 1 ? " " : ""}
                    </span>)}
                  {index === 0 && (
                    <span className="sr-only"> — Car Rental, Airport Transfers &amp; Wedding Vehicle Hire in Sri Lanka</span>
                  )}
                </>
              );
              return index === 0 ? (
                <h1 key={index} className={"ga-title ga-title-"+index} aria-hidden={titleIndex !== index}>{inner}</h1>
              ) : (
                <p key={index} className={"ga-title ga-title-"+index} aria-label={slide.title} aria-hidden={titleIndex !== index}>{inner}</p>
              );
            })}
              {slides.map((slide, index) => (
                <div className="ga-caption" key={`caption-${index}`} aria-hidden={caption !== index}>
                  <p className="ga-caption-title">{slide.subtitle}</p>
                  <p>{slide.description}</p>
                </div>
              ))}
            </div>
            <div className="ga-mist" ref={mist} aria-hidden="true" />
            <div className="ga-hero-fade" />
          </div>

          <HeroStatsBar items={statItems} />
        </section>
      )}
    </div>

    {detail && <>
      <div className={"ga-detail" + (closing ? " is-closing" : "")} ref={panel} role="region" aria-labelledby="ga-destination-name">
        <div className="ga-detail-inner">
          <div className="ga-breadcrumb">
            <button type="button" onClick={() => closeDetail()} ref={crumb}>Home</button><ChevronRight />
            <button type="button" onClick={() => closeDetail(() => showDestinations(null))}>Destinations</button><ChevronRight />
            <span>Destination Details</span><ChevronRight /><span>{detail.name}</span>
          </div>
          <div className="ga-detail-columns">
            <div>
              <div className={"ga-main-photo" + (flying ? " is-flying" : "")} ref={mainPhoto}>
                {activePhoto ? (
                  <img src={activePhoto.src} alt={`${detail.name} — ${activePhoto.label}`} />
                ) : (
                  <div className="flex h-full min-h-[260px] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">No photo uploaded</div>
                )}
                {heart(detail.id)}
              </div>
              {gallery.length > 1 && (
                <div className="ga-gallery ga-reveal">{gallery.map(({src,label},index) =>
                  <button type="button" key={`${src}-${index}`} aria-label={"Show " + label.toLowerCase()} aria-pressed={photoIndex === index} onClick={() => setPhotoIndex(index)}><img src={src} alt={`${detail.name} ${label}`} /></button>)}</div>
              )}
            </div>
            <div className="ga-detail-copy" key={detail.id}>
              <div className="ga-reveal"><h2 id="ga-destination-name" className="ga-detail-heading">{detail.name}</h2><p className="ga-provider"><MapPin size={16} />{detail.area}, Sri Lanka</p></div>
              <div className="ga-about ga-reveal"><h3>About the Destination</h3><p>{detail.description}</p></div>
              <div className="ga-booking ga-reveal" id="ga-booking">
                <span className="ga-quote font-bold">Plan Your Trip</span>
                <div className="ga-trip-dates">
                  <label className="ga-trip-date-field">
                    <small>Travel Date</small>
                    <span className="font-bold">{shortDate(displayPickup)}</span>
                    <input
                      type="date"
                      aria-label="Travel Date"
                      className="ga-trip-date-input"
                      value={displayPickup}
                      min={todayKey || undefined}
                      onClick={e => { try { e.currentTarget.showPicker?.(); } catch {} }}
                      onChange={e => {
                        const next = e.target.value;
                        setDisplayDates(prev => ({
                          pickup: next,
                          ret: prev.ret && next && prev.ret < next ? next : prev.ret,
                        }));
                        setPrepared(false);
                      }}
                    />
                  </label>
                  <label className="ga-trip-date-field">
                    <small>Return Date</small>
                    <span className="font-bold">{shortDate(displayReturn)}</span>
                    <input
                      type="date"
                      aria-label="Return Date"
                      className="ga-trip-date-input"
                      value={displayReturn}
                      min={displayPickup || todayKey || undefined}
                      onClick={e => { try { e.currentTarget.showPicker?.(); } catch {} }}
                      onChange={e => {
                        const next = e.target.value;
                        setDisplayDates(prev => ({ ...prev, ret: next }));
                        setPrepared(false);
                      }}
                    />
                  </label>
                </div>
                <div className="ga-booking-passengers"><span>Passengers</span>
                  <Stepper label="passengers" value={passengers} min={1} change={n => {setPassengers(n);setPrepared(false);}} />
                </div>
                <a
                  href={detailWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={"ga-request" + (prepared ? " is-prepared" : "")}
                  onClick={() => setPrepared(true)}
                >
                  {prepared ? (
                    <><Check size={17} /> Opened in WhatsApp — Send Again</>
                  ) : (
                    <><MessageCircle size={17} /> Request Trip on WhatsApp</>
                  )}
                </a>
              </div>
              {detail.nearby.length > 0 && (
                <div className="ga-reviews ga-reveal">
                  <div><span className="font-bold">Nearby Attractions</span><p>{detail.nearby.join(" / ")}</p></div>
                </div>
              )}
              {detail.highlights.length > 0 && (
                <div className="ga-specs ga-reveal"><h3>Travel Highlights</h3>
                  <div className="ga-spec-grid">{detail.highlights.map(highlight =>
                    <div key={highlight}><Compass /><span><span className="ga-spec-text">{highlight}</span></span></div>)}
                  </div>
                </div>
              )}
            </div>
          </div>
          <section className="ga-similar ga-reveal">
            <div className="ga-section-heading"><h2>More Destinations</h2></div>
            <div className="ga-grid">{entries.filter(entry => entry.id !== detail.id)
              .slice(0,4).map((entry,index) => card(entry,index,true))}</div>
          </section>
        </div>
      </div>
      {flying && <div className="ga-flight" ref={flight} aria-hidden="true"><img src={detail.image} alt="" /></div>}
    </>}
  </div>
  <div className="isolate" inert={!!detail}>
    <main>
      {afterHero}
      {beforeDestinations}
      <div className="ga-cinematic ga-destinations-wrap">
        <section className="ga-fleet" ref={destinationGrid} id="destinations">
          <div className="ga-section-heading"><h2>{exploreHeading}</h2><button type="button" className="ga-outline" onClick={() => showDestinations(null)}>{viewAllLabel}</button></div>
          <div className="ga-grid">{entries.filter(entry => filter === null || entry.id === filter).map((entry,index) => card(entry,index))}</div>
        </section>
      </div>
      {feedback}
      {siteContent}
    </main>
    {footer}
  </div></>;
}

