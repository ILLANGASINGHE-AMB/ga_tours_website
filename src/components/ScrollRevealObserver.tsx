"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const SKIP_SECTION_SELECTOR = [
  "[aria-labelledby='why-ga-tours-heading']",
  "[aria-labelledby='about-ga-tours-heading']",
  "[aria-labelledby='moments-gallery-title']",
  "[aria-labelledby='ga-services-title']",
  "#destinations",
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
    // Skip Admin CMS completely (works for both /admin and hidden secret admin URLs)
    if (pathname?.startsWith("/admin") || document.querySelector(".admin-root")) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") return;

    const observedElements = new Set<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const target = entry.target as HTMLElement;
          target.classList.add("ga-in-view");
          observedElements.delete(target);
          io.unobserve(target);
        });
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px 40px 0px",
      }
    );

    const registerSection = (section: Element, isFirstVisibleHero: boolean) => {
      const htmlSection = section as HTMLElement;
      if (htmlSection.dataset.gaRevealInit === "1") return;
      if (section.matches(SKIP_SECTION_SELECTOR)) return;
      if (section.closest(SKIP_SECTION_SELECTOR)) return;
      if (hasStickyOrFreightContext(section)) return;
      if (
        section.className &&
        typeof section.className === "string" &&
        /track/i.test(section.className)
      ) {
        return;
      }

      htmlSection.dataset.gaRevealInit = "1";
      const vh = window.innerHeight || 800;
      const rect = section.getBoundingClientRect();

      // Leave the first above-the-fold hero section's own keyframes untouched
      if (!isFirstVisibleHero) {
        htmlSection.classList.add("ga-reveal-section");
        if (rect.top < vh * 0.9) {
          requestAnimationFrame(() => htmlSection.classList.add("ga-in-view"));
        } else {
          io.observe(htmlSection);
          observedElements.add(htmlSection);
        }
      }

      // Apply subtle staggered pop-up animation to content items inside the section
      const popCandidates = Array.from(
        section.querySelectorAll(
          "article, blockquote, figure, form, .rounded-2xl, .rounded-3xl"
        )
      ).filter((el) => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.dataset.gaPopInit === "1") return false;
        if (el.matches(SKIP_SECTION_SELECTOR)) return false;
        if (el.closest(SKIP_SECTION_SELECTOR)) return false;
        // Skip elements that already use explicit hero keyframe entrance
        if (
          el.classList.contains("ga-hero-enter") ||
          el.classList.contains("ga-hero-enter-delay")
        ) {
          return false;
        }
        // Avoid nesting pop-up inside another pop-up card
        const parentPop = el.parentElement?.closest(".ga-reveal-pop");
        if (parentPop && section.contains(parentPop)) return false;
        const box = el.getBoundingClientRect();
        return box.height >= 28 && box.width >= 60;
      });

      popCandidates.forEach((el, idx) => {
        const htmlEl = el as HTMLElement;
        htmlEl.dataset.gaPopInit = "1";
        htmlEl.classList.add("ga-reveal-pop");
        const delay = Math.min(idx % 6, 5) * 75;
        htmlEl.style.transitionDelay = `${delay}ms`;

        const elRect = htmlEl.getBoundingClientRect();
        if (elRect.top < vh * 0.9) {
          requestAnimationFrame(() => htmlEl.classList.add("ga-in-view"));
        } else {
          io.observe(htmlEl);
          observedElements.add(htmlEl);
        }
      });
    };

    let scanRaf = 0;
    const scan = () => {
      scanRaf = 0;
      const main = document.querySelector("main") || document.body;
      const sections = Array.from(main.querySelectorAll("section:not([data-ga-reveal-init='1'])"));

      sections.forEach((section, index) => {
        const hasHeroChild = Boolean(
          section.querySelector(".ga-hero-enter, .ga-hero-enter-delay")
        );
        registerSection(section, index === 0 && hasHeroChild);
      });

      // Keep footer always visible so scrolling to the bottom never shows blank space
      const footer = document.querySelector("footer");
      if (footer) {
        footer.classList.remove("ga-reveal-section");
        footer.classList.add("ga-in-view");
      }
    };

    const scheduleScan = () => {
      if (!scanRaf) {
        scanRaf = requestAnimationFrame(scan);
      }
    };

    // Initial pass + delayed pass for streamed Next.js dynamic routes
    scan();
    const t1 = window.setTimeout(scheduleScan, 120);
    const t2 = window.setTimeout(scheduleScan, 360);

    // Watch DOM changes via rAF debounce so rapid updates never cause layout thrashing
    const targetRoot = document.querySelector("main") || document.body;
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          scheduleScan();
          break;
        }
      }
    });
    mo.observe(targetRoot, { childList: true, subtree: true });

    // Throttled safety fallback on scroll so nothing ever stays invisible
    let scrollRaf = 0;
    const runScrollFallback = () => {
      scrollRaf = 0;
      if (observedElements.size === 0) return;
      const vh = window.innerHeight || 800;
      observedElements.forEach((el) => {
        if (el.classList.contains("ga-in-view")) {
          observedElements.delete(el);
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.top < vh + 40 || rect.bottom < vh) {
          el.classList.add("ga-in-view");
          observedElements.delete(el);
          io.unobserve(el);
        }
      });
    };

    const onScrollFallback = () => {
      if (observedElements.size === 0) return;
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(runScrollFallback);
      }
    };

    window.addEventListener("scroll", onScrollFallback, { passive: true });

    return () => {
      cancelAnimationFrame(scanRaf);
      cancelAnimationFrame(scrollRaf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      mo.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScrollFallback);
    };
  }, [pathname]);

  return null;
}
