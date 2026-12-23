"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const SKIP_SECTION_SELECTOR = [
  "[aria-labelledby='why-ga-tours-heading']",
  "[aria-labelledby='about-ga-tours-heading']",
  "[aria-labelledby='moments-gallery-title']",
  "[aria-labelledby='ga-services-title']",
  "[data-no-reveal]",
  ".ga-hero",
].join(",");

function hasStickyOrFreightContext(el: Element): boolean {
  const style = window.getComputedStyle(el);
  if (style.position === "sticky" || style.position === "fixed") return true;
  if (el.querySelector("[style*='sticky']")) return true;
  if (typeof el.className === "string" && /freight/i.test(el.className)) return true;
  if (el.closest("[class*='freight']")) return true;
  return false;
}

export function ScrollRevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    // Skip Admin CMS completely
    if (pathname?.startsWith("/admin")) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") return;

    const observedElements: Element[] = [];
    const timers: number[] = [];

    const setupReveals = () => {
      const main = document.querySelector("main") || document.body;
      const sections = Array.from(main.querySelectorAll("section"));

      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target as HTMLElement;
            target.classList.add("ga-in-view");
            io.unobserve(target);
          });
        },
        {
          threshold: 0.08,
          rootMargin: "0px 0px -36px 0px",
        }
      );

      const vh = window.innerHeight || 800;

      sections.forEach((section) => {
        if (section.matches(SKIP_SECTION_SELECTOR)) return;
        if (section.closest(SKIP_SECTION_SELECTOR)) return;
        if (hasStickyOrFreightContext(section)) return;
        // Skip scroll-track sections (e.g. FreightScroll with tall multi-viewport tracks)
        if (section.className && typeof section.className === "string" && /track/i.test(section.className)) {
          return;
        }

        // Apply section appearing animation
        if (!section.classList.contains("ga-reveal-section")) {
          section.classList.add("ga-reveal-section");
        }

        const rect = section.getBoundingClientRect();
        if (rect.top < vh * 0.92) {
          // Immediately animate above-the-fold sections in without waiting for scroll
          requestAnimationFrame(() => section.classList.add("ga-in-view"));
        } else {
          io.observe(section);
          observedElements.push(section);
        }

        // Apply subtle staggered pop-up animation to content items inside the section
        const popCandidates = Array.from(
          section.querySelectorAll(
            "article, blockquote, figure, form, .rounded-2xl, .rounded-3xl"
          )
        ).filter((el) => {
          if (el.matches(SKIP_SECTION_SELECTOR)) return false;
          if (el.closest(SKIP_SECTION_SELECTOR)) return false;
          // Avoid nesting pop-up inside another pop-up card
          const parentPop = el.parentElement?.closest(".ga-reveal-pop");
          if (parentPop && section.contains(parentPop)) return false;
          // Skip tiny decorative wrappers or images inside cards
          const box = el.getBoundingClientRect();
          return box.height >= 28 && box.width >= 60;
        });

        popCandidates.forEach((el, idx) => {
          const htmlEl = el as HTMLElement;
          if (!htmlEl.classList.contains("ga-reveal-pop")) {
            htmlEl.classList.add("ga-reveal-pop");
          }
          const delay = Math.min(idx % 6, 5) * 70;
          htmlEl.style.transitionDelay = `${delay}ms`;

          const elRect = htmlEl.getBoundingClientRect();
          if (elRect.top < vh * 0.94) {
            requestAnimationFrame(() => htmlEl.classList.add("ga-in-view"));
          } else {
            io.observe(htmlEl);
            observedElements.push(htmlEl);
          }
        });
      });

      // Also gently reveal footer
      const footer = document.querySelector("footer");
      if (footer && !footer.classList.contains("ga-reveal-section")) {
        footer.classList.add("ga-reveal-section");
        if (footer.getBoundingClientRect().top < vh * 0.98) {
          requestAnimationFrame(() => footer.classList.add("ga-in-view"));
        } else {
          io.observe(footer);
          observedElements.push(footer);
        }
      }

      // Safety fallback: ensure elements never stay hidden if user jumps rapidly
      const fallback = () => {
        const currentVh = window.innerHeight || 800;
        observedElements.forEach((el) => {
          if (el.classList.contains("ga-in-view")) return;
          if (el.getBoundingClientRect().top < currentVh * 1.05) {
            el.classList.add("ga-in-view");
          }
        });
      };

      window.addEventListener("scroll", fallback, { passive: true });

      return () => {
        window.removeEventListener("scroll", fallback);
        io.disconnect();
      };
    };

    let cleanupInner: (() => void) | undefined;
    const t = window.setTimeout(() => {
      cleanupInner = setupReveals();
    }, 60);
    timers.push(t);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      cleanupInner?.();
    };
  }, [pathname]);

  return null;
}
