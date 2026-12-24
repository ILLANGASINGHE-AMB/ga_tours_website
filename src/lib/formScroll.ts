/**
 * Mobile-safe scroll & focus helpers for multi-step and long forms.
 *
 * Prevents mobile browsers (iOS Safari, Android Chrome) from unexpectedly
 * jumping the viewport upward when switching form steps, dismissing the
 * soft keyboard, or shrinking a card's height.
 */

export function isMobileOrTouchViewport(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(pointer: coarse)").matches ||
    window.matchMedia("(max-width: 767px)").matches
  );
}

/**
 * Dismiss an open mobile virtual keyboard cleanly before mutating step DOM.
 */
export function blurActiveFormField(): void {
  if (typeof document === "undefined") return;
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement
  ) {
    active.blur();
  }
}

export interface StepScrollSnapshot {
  prevScrollY: number;
  prevCardTop: number;
}

export function captureFormScrollSnapshot(
  cardEl: HTMLElement | null
): StepScrollSnapshot | null {
  if (typeof window === "undefined" || !cardEl) return null;
  return {
    prevScrollY: window.scrollY,
    prevCardTop: cardEl.getBoundingClientRect().top,
  };
}

/**
 * Stabilize scroll position after a form step changes or transitions to a
 * confirmation state:
 *
 * - If the top of the card was ALREADY visible on screen, hold the viewport
 *   steady (never allow browser scroll-clamping or focus quirks to jump up).
 * - If the user had scrolled down deep inside a tall mobile step so the top
 *   of the card is above the fixed header, align cleanly to the top of the
 *   card (just below the header) so the next step starts cleanly in view
 *   without ever jumping above the form section.
 */
export function stabilizeFormStepScroll(
  cardEl: HTMLElement | null,
  snapshot: StepScrollSnapshot | null,
  headerOffset = 92
): () => void {
  if (typeof window === "undefined" || !cardEl || !snapshot) {
    return () => {};
  }

  let raf1 = 0;
  let raf2 = 0;
  let settleTimer = 0;

  const apply = (smooth: boolean) => {
    const rect = cardEl.getBoundingClientRect();
    const cardDocTop = window.scrollY + rect.top;

    // Case A: User had scrolled past the top of the card while filling out a tall step.
    // Bring the top of the card cleanly into view right under the header.
    if (snapshot.prevCardTop < headerOffset - 12) {
      const targetTop = Math.max(0, Math.round(cardDocTop - headerOffset));
      // Only scroll if we're meaningfully off from the top of the card.
      if (Math.abs(window.scrollY - targetTop) > 12) {
        window.scrollTo({
          top: targetTop,
          behavior: smooth ? "smooth" : "instant",
        });
      }
      return;
    }

    // Case B: Card top was already visible on screen. Keep the card anchored at the
    // same visual position (preventing any upward jump caused by step height changes
    // or keyboard dismissal).
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const desiredScrollY = Math.min(snapshot.prevScrollY, maxScroll);
    if (Math.abs(window.scrollY - desiredScrollY) > 4) {
      window.scrollTo({ top: desiredScrollY, behavior: "instant" });
    }
  };

  const guardAsyncJump = () => {
    // Only correct if an async mobile keyboard close yanked the viewport above the card.
    const rect = cardEl.getBoundingClientRect();
    if (
      rect.top > window.innerHeight * 0.55 &&
      snapshot.prevCardTop < window.innerHeight * 0.45
    ) {
      const targetTop = Math.max(
        0,
        Math.round(window.scrollY + rect.top - headerOffset)
      );
      window.scrollTo({ top: targetTop, behavior: "instant" });
    }
  };

  // Run immediately after layout commit to kill any synchronous browser jump,
  // then re-check after paint and after iOS/Android soft keyboard finishes closing.
  apply(false);
  raf1 = window.requestAnimationFrame(() => {
    apply(false);
    raf2 = window.requestAnimationFrame(guardAsyncJump);
  });
  settleTimer = window.setTimeout(guardAsyncJump, 220);

  return () => {
    window.cancelAnimationFrame(raf1);
    window.cancelAnimationFrame(raf2);
    window.clearTimeout(settleTimer);
  };
}
