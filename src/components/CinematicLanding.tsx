"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MapPin, ChevronRight, Heart, Minus, Plus, Compass } from "lucide-react";
import { preload } from "react-dom";
import type { DestinationEntry, HomeHeroContent, NavContent } from "@/types/cms";
import type { HeroStatItem } from "@/lib/heroStats";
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

export function CinematicLanding({ nav, services, heroData, destinations: destinationList, exploreHeading, viewAllLabel, afterHero, beforeDestinations, feedback, footer, children: siteContent }: {
  nav: NavContent;
  services?: { label: string; href: string }[];
  heroData: HomeHeroContent;
  destinations: DestinationEntry[];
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
  preload(slides[0].image, { as: "image", fetchPriority: "high" });
  const entries = destinationList.map((d, id) => ({ ...d, id }));
  const [active, setActive] = useState(0);
  const [titleIndex, setTitleIndex] = useState(0);
  const [caption, setCaption] = useState(0);
  const [solid, setSolid] = useState(false);
  const [filter, setFilter] = useState<number | null>(null);
  const [likes, setLikes] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [flying, setFlying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [passengers, setPassengers] = useState(1);
  const [prepared, setPrepared] = useState(false);
  const detail = selected === null ? null : entries[selected];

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
  const trigger = useRef<HTMLButtonElement | null>(null);
  const crumb = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function go(index: number) {
    if (wipe.current) { pending.current = index; return; }
    if (current.current === index) return;
    queue.current = queue.current.filter(item => item !== index);
    wipe.current = { from:current.current, to:index, start:performance.now(), started:false, captionShown:false };
    current.current = index;
    setActive(index);
    setCaption(-1);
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
    let frame = 0;
    let x = 0;
    let y = 0;
    let scrollDirty = true;
    let navSolid = false;
    last.current = performance.now();
    const params = new URLSearchParams(location.search);
    root.current?.classList.toggle("ga-record", params.has("rec"));
    function queueScroll() {
      scrollDirty = true;
    }
    function applyScroll() {
      const nextSolid = scrollY > innerHeight * .3;
      if (nextSolid !== navSolid) {
        navSolid = nextSolid;
        setSolid(nextSolid);
      }
      const distance = reduced.matches ? 0 : Math.min(scrollY, innerHeight);
      hero.current?.style.setProperty("--scroll", distance + "px");
      hero.current?.style.setProperty("--progress", String(distance/innerHeight));
    }
    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      x = event.clientX/innerWidth-.5;
      y = event.clientY/innerHeight-.5;
      if (!cursor.current) return;
      cursor.current.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
      cursor.current.classList.add("is-visible");
      cursor.current.classList.toggle("is-hover", !!(event.target as Element).closest("a,button"));
    }
    const press = () => cursor.current?.classList.add("is-pressed");
    const release = () => cursor.current?.classList.remove("is-pressed");
    const leave = () => cursor.current?.classList.remove("is-visible","is-pressed");
    function animate(now: number) {
      if (scrollDirty) {
        scrollDirty = false;
        applyScroll();
      }
      const job = wipe.current;
      if (job) {
        const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now-job.start)/1250));
        const p = ease(t);
        const incoming = layers.current[job.to]!;
        const outgoing = layers.current[job.from]!;
        incoming.style.maskImage = `linear-gradient(to left,#000 ${p*135-35}%,#0009 ${p*135-17.5}%,transparent ${p*135}%)`;
        if (!job.started) {
          incoming.style.visibility = "visible";
          incoming.style.zIndex = "2";
          outgoing.style.zIndex = "1";
          job.started = true;
        }
        photos.current[job.to]!.style.transform = `translateX(${2*(1-p)}%) scale(${1.12-.08*p})`;
        photos.current[job.from]!.style.transform = `translateX(${-2*p}%) scale(${1.04+.05*p})`;
        if (mist.current) {
          mist.current.style.left = (117.5-135*p) + "%";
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
      } else if (!reduced.matches && !document.hidden && !panel.current && scrollY < innerHeight*.86) {
        const age = (now-last.current)/1000;
        const picture = photos.current[current.current];
        if (picture) picture.style.transform = `translate(${x*1.2}%,${y}%) scale(${1.04+.0035*Math.min(age,12)})`;
        if (age >= 5.2 && slides.length > 1) go(pickNextRandom());
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    window.addEventListener("scroll", queueScroll, { passive:true });
    window.addEventListener("resize", queueScroll);
    reduced.addEventListener("change", queueScroll);
    window.addEventListener("pointermove",move);
    window.addEventListener("pointerdown",press);
    window.addEventListener("pointerup",release);
    window.addEventListener("pointercancel",leave);
    document.documentElement.addEventListener("pointerleave",leave);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
      window.removeEventListener("scroll", queueScroll);
      window.removeEventListener("resize", queueScroll);
      reduced.removeEventListener("change", queueScroll);
      window.removeEventListener("pointermove",move);
      window.removeEventListener("pointerdown",press);
      window.removeEventListener("pointerup",release);
      window.removeEventListener("pointercancel",leave);
      document.documentElement.removeEventListener("pointerleave",leave);
    };
  }, []);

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
    const position = (rect: DOMRect, radius: string) => ({
      top:rect.top+"px", left:rect.left+"px", width:rect.width+"px", height:rect.height+"px", borderRadius:radius,
    });
    const animation = flight.current.animate([
      position(origin.current,"12px"), position(mainPhoto.current.getBoundingClientRect(),"10px"),
    ], { duration:900, easing:"cubic-bezier(.65,0,.35,1)", fill:"both" });
    origin.current = null;
    animation.onfinish = () => setFlying(false);
    return () => animation.cancel();
  }, [selected]);

  function showDestinations(next: number | null) {
    setFilter(next);
    destinationGrid.current?.scrollIntoView({behavior:"smooth"});
  }
  function openDetail(id: number, button: HTMLButtonElement) {
    if (closing) return;
    if (!detail) trigger.current = button;
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    origin.current = motion ? button.getBoundingClientRect() : null;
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
  const displayPickup = "2026-12-22";
  const defaultReturn = dateOf(displayPickup);
  defaultReturn.setDate(defaultReturn.getDate()+5);
  const displayReturn = keyOf(defaultReturn);

  function heart(id: number) {
    return <button type="button" className="ga-heart" aria-label={"Save " + entries[id].name}
      aria-pressed={likes.includes(id)} onClick={() => setLikes(items => items.includes(id) ? items.filter(item => item !== id) : [...items,id])}><Heart /></button>;
  }
  function card(entry: typeof entries[number], index: number, similar = false) {
    return <article key={entry.id} className={"ga-card" + (similar ? " is-revealed" : "")}
      style={{"--i":index%4,"--small-i":index%2} as CSSProperties}>
      <button type="button" className="ga-card-link" aria-label={"View " + entry.name} onClick={event => openDetail(entry.id,event.currentTarget)}>
        {entry.image ? (
          <img src={entry.image} alt={`${entry.name}, ${entry.area} — Sri Lanka private tour destination`} loading="lazy" />
        ) : (
          <div className="h-full w-full bg-surface-alt" />
        )}
        <span className="ga-price">Explore</span>
        <span className="ga-card-copy"><span className="ga-card-title">{entry.name}</span>
          <span className="ga-location"><MapPin />{entry.area}</span>
        </span>
      </button>{heart(entry.id)}
    </article>;
  }


  const gallery = detail ? [
    { src: detail.image, label: "Destination overview", crop: "" },
    { src: detail.image, label: "Closer view", crop: "is-close" },
    { src: detail.image, label: "Scenic detail", crop: "is-front" },
  ] : [];
  const activePhoto = gallery[photoIndex];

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
      <div className="ga-mobile-hero-wrap">
        <MobileHero slides={slides} stats={statItems} active={active} onSelect={go} />
      </div>

      <section className="ga-hero ga-hero--desktop" ref={hero} aria-label="GA Tours services and fleet">
        <div className="ga-cinema">
          <div className="ga-slides">{slides.map((slide,index) =>
            <div key={index} className="ga-slide" ref={node => { layers.current[index] = node; }} aria-hidden={index !== active}>
              <img className="ga-slide-ambient" src={slide.image} alt={`${slide.mobileTitle || slide.title} backdrop`} aria-hidden="true" />
              <img className="ga-slide-photo" src={slide.image} alt={`${slide.mobileTitle || slide.title} — GA Tours Car Rental, Tours & Vehicle Hire Sri Lanka`} style={{objectPosition:"center "+slide.position}}
                ref={node => { photos.current[index] = node; }} fetchPriority={index === 0 ? "high" : "low"} />
              <div className="ga-tint" />
            </div>)}</div>
          <div className="ga-hero-titles">{slides.map((slide,index) => {
            const inner = (
              <>
                {slide.lines.map((line,lineIndex) =>
                  <span className="ga-title-line" key={lineIndex}>
                    {line.split(" ").map((word,wordIndex) =>
                      <span className="ga-word-mask" key={wordIndex}>
                        <span style={{"--word":wordIndex+2*lineIndex} as CSSProperties}>{word}</span>{" "}
                      </span>)}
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
            {caption >= 0 && (
              <div className="ga-caption" key={caption}>
                <p className="ga-caption-title">{slides[caption].subtitle}</p>
                <p>{slides[caption].description}</p>
              </div>
            )}
          </div>
          <div className="ga-mist" ref={mist} aria-hidden="true" />
          <div className="ga-hero-fade" />
        </div>

        <HeroStatsBar items={statItems} />
      </section>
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
                <img src={activePhoto.src} className={activePhoto.crop} alt={`${detail.name} — ${activePhoto.label}`} />{heart(detail.id)}
              </div>
              <div className="ga-gallery ga-reveal">{gallery.map(({src,label,crop},index) =>
                <button type="button" key={label} aria-label={"Show " + label.toLowerCase()} aria-pressed={photoIndex === index} onClick={() => setPhotoIndex(index)}><img src={src} className={crop} alt={`${detail.name} ${label}`} /></button>)}</div>
            </div>
            <div className="ga-detail-copy" key={detail.id}>
              <div className="ga-reveal"><h2 id="ga-destination-name" className="ga-detail-heading">{detail.name}</h2><p className="ga-provider"><MapPin size={16} />{detail.area}, Sri Lanka</p></div>
              <div className="ga-about ga-reveal"><h3>About the Destination</h3><p>{detail.description}</p></div>
              <div className="ga-booking ga-reveal" id="ga-booking">
                <span className="ga-quote font-bold">Plan Your Trip</span>
                <div className="ga-trip-dates">
                  <div><small>Travel Date</small><span className="font-bold">{shortDate(displayPickup)}</span></div>
                  <div><small>Return Date</small><span className="font-bold">{shortDate(displayReturn)}</span></div>
                </div>
                <div className="ga-booking-passengers"><span>Passengers</span>
                  <Stepper label="passengers" value={passengers} min={1} change={n => {setPassengers(n);setPrepared(false);}} />
                </div>
                <button type="button" className={"ga-request" + (prepared ? " is-prepared" : "")} onClick={() => setPrepared(true)}>{prepared ? "Request Prepared ✓" : "Request Trip"}</button>
              </div>
              <div className="ga-reviews ga-reveal">
                <div><span className="font-bold">Nearby Attractions</span><p>{detail.nearby.join(" / ")}</p></div>
              </div>
              <div className="ga-specs ga-reveal"><h3>Travel Highlights</h3>
                <div className="ga-spec-grid">{detail.highlights.map(highlight =>
                  <div key={highlight}><Compass /><span><span className="ga-spec-text">{highlight}</span></span></div>)}
                </div>
              </div>
            </div>
          </div>
          <section className="ga-similar ga-reveal">
            <div className="ga-section-heading"><h2>More Destinations</h2></div>
            <div className="ga-grid">{entries.filter(entry => entry.id !== detail.id)
              .slice(0,4).map((entry,index) => card(entry,index,true))}</div>
          </section>
        </div>
      </div>
      {flying && <div className="ga-flight" ref={flight} aria-hidden="true"><img src={detail.image} alt={detail.name} /></div>}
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

