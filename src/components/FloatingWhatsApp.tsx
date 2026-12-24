"use client";

import { useEffect, useRef, useState } from "react";
import { Phone, X } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/utils";
import styles from "./FloatingWhatsApp.module.css";

function cleanTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function FacebookGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#FFFFFF"
        d="M13.5 22v-8.2h2.75l.42-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14A22.7 22.7 0 0 0 14.32 4c-2.45 0-4.12 1.49-4.12 4.24v2.36H7.44v3.2h2.76V22h3.3z"
      />
    </svg>
  );
}

function GmailGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#EA4335" d="M4.5 6.8L12 12.4l7.5-5.6v2.1L12 14.5 4.5 8.9z" />
      <path fill="#4285F4" d="M3 7.6v10.2c0 .7.6 1.2 1.2 1.2H6v-7.7L3 9V7.6z" />
      <path fill="#34A853" d="M21 7.6v10.2c0 .7-.6 1.2-1.2 1.2H18v-7.7L21 9V7.6z" />
      <path fill="#FBBC04" d="M18 11.3V7.9l2.1-1.6c.5-.4 1.2 0 1.2.6V9L18 11.3z" />
      <path fill="#C5221F" d="M6 11.3V7.9L3.9 6.3c-.5-.4-1.2 0-1.2.6V9L6 11.3z" />
      <path fill="#EA4335" d="M6 7.9l6 4.5 6-4.5v3.4l-6 4.5-6-4.5V7.9z" />
    </svg>
  );
}

function WhatsAppGlyph({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#11181c"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12.04 3.2A8.74 8.74 0 0 0 4.5 16.36L3.4 20.4l4.15-1.08A8.74 8.74 0 1 0 12.04 3.2Zm0 1.65a7.09 7.09 0 0 1 0 14.18 7.02 7.02 0 0 1-3.61-.99l-.26-.15-2.68.7.72-2.61-.17-.27a7.09 7.09 0 0 1 6-10.86Zm-2.5 3.6c-.18-.4-.37-.41-.54-.42h-.46c-.16 0-.42.06-.64.3s-.84.82-.84 2 .86 2.32.98 2.48c.12.16 1.66 2.66 4.1 3.62 2.03.8 2.44.64 2.88.6.44-.04 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28s-1.42-.7-1.64-.78c-.22-.08-.38-.12-.54.12s-.62.78-.76.94c-.14.16-.28.18-.52.06a6.56 6.56 0 0 1-1.93-1.19 7.22 7.22 0 0 1-1.33-1.66c-.14-.24-.02-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.53-1.32-.74-1.8Z"
      />
    </svg>
  );
}

export function FloatingWhatsApp({
  phone,
  companyName,
  callPhone = "+94 77 607 8753",
  email = "gatours77@gmail.com",
  facebookUrl = "https://www.facebook.com/share/1By83REjZe/?mibextid=wwXIfr",
}: {
  phone: string;
  companyName: string;
  callPhone?: string;
  email?: string;
  facebookUrl?: string;
}) {
  const [open, setOpen] = useState(false);
  const [inputFocusedMobile, setInputFocusedMobile] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Hide floating button smoothly on mobile while typing in a form field so it never blocks inputs or Continue buttons
  useEffect(() => {
    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };
    const updateFocus = () => {
      const mobile = window.matchMedia("(max-width: 767px)").matches;
      const focused = mobile && isEditable(document.activeElement);
      setInputFocusedMobile(focused);
      if (focused) setOpen(false);
    };
    const onFocusOut = () => {
      window.setTimeout(updateFocus, 60);
    };
    document.addEventListener("focusin", updateFocus);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", updateFocus);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  const waHref = buildWhatsAppUrl(
    phone,
    `Hello ${companyName}, I would like to inquire about vehicle availability and pricing.`
  );

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const btnBase =
    "inline-flex h-11 w-11 items-center justify-center rounded-full shadow-md transition duration-200 hover:scale-105 active:scale-95";

  return (
    <div
      ref={containerRef}
      className={`fixed bottom-[max(14px,env(safe-area-inset-bottom))] right-[max(14px,env(safe-area-inset-right))] sm:bottom-5 sm:right-5 z-40 flex flex-col items-center gap-2.5 transition-all duration-200 ${
        inputFocusedMobile ? "opacity-0 translate-y-3 pointer-events-none" : "opacity-100 translate-y-0"
      }`}
      aria-label="Quick contact actions"
      aria-hidden={inputFocusedMobile || undefined}
    >
      {/* Expands upward on click/tap for both mobile and desktop */}
      <div
        aria-hidden={!open}
        inert={!open}
        className={`flex flex-col items-center gap-2 transition-all duration-200 ease-out origin-bottom ${
          open
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto visible"
            : "opacity-0 scale-90 translate-y-2 pointer-events-none invisible"
        }`}
      >
        {facebookUrl && (
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visit our Facebook page"
            title="Facebook"
            onClick={() => setOpen(false)}
            className={`${btnBase} bg-[#1877F2] text-white shadow-[#1877F2]/25`}
          >
            <FacebookGlyph className="h-[18px] w-[18px]" />
          </a>
        )}

        {email && (
          <a
            href={`mailto:${email}`}
            aria-label={`Email us at ${email}`}
            title={`Email: ${email}`}
            onClick={() => setOpen(false)}
            className={`${btnBase} border border-black/10 bg-white text-[#1d2926] shadow-black/15`}
          >
            <GmailGlyph className="h-[18px] w-[18px]" />
          </a>
        )}

        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          title="WhatsApp"
          onClick={() => setOpen(false)}
          className={`${btnBase} bg-[#25D366] text-[#11181c] shadow-[#25D366]/30 hover:brightness-105`}
        >
          <WhatsAppGlyph className="h-[22px] w-[22px]" />
        </a>

        {callPhone && (
          <a
            href={cleanTelHref(callPhone)}
            aria-label={`Call us at ${callPhone}`}
            title={`Call: ${callPhone}`}
            onClick={() => setOpen(false)}
            className={`${btnBase} border border-black/10 bg-[#eff1ee] text-[#1d2926] shadow-black/15 hover:bg-white`}
          >
            <Phone className="h-[18px] w-[18px] fill-current stroke-[1.75]" />
          </a>
        )}
      </div>

      {/* Animated pulsing contact toggle button (mobile & desktop) */}
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close quick contact menu" : "Open quick contact menu"}
        onClick={() => setOpen((prev) => !prev)}
        className={`${styles.trigger} ${
          open
            ? "bg-[#1d1a1c] text-white shadow-black/25"
            : `${styles.triggerPulsing} bg-[#25D366] text-[#11181c] shadow-[#25D366]/35 hover:brightness-105`
        } inline-flex h-12 w-12 sm:h-[52px] sm:w-[52px] items-center justify-center rounded-full shadow-lg transition duration-200 hover:scale-105 active:scale-95`}
      >
        {open ? (
          <X className="h-5 w-5" strokeWidth={2.2} />
        ) : (
          <WhatsAppGlyph className="h-6 w-6" />
        )}
      </button>
    </div>
  );
}
