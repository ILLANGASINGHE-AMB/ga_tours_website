"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Globe, X } from "lucide-react";
import {
  LANGUAGES,
  type LanguageOption,
  currentLanguage,
  loadGoogleTranslate,
  setLanguageCookie,
} from "@/lib/googleTranslate";

export { LANGUAGES };

const DISMISSED_KEY = "ga-translate-prompt-dismissed";

/** The supported language that matches the visitor's browser language, or null (English or unsupported). */
function browserLanguage(): LanguageOption | null {
  for (const raw of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const full = raw.toLowerCase();
    const base = full.split("-")[0];
    if (base === "en") return null;
    const hit =
      LANGUAGES.find((l) => l.code.toLowerCase() === full) ??
      LANGUAGES.find((l) => l.code.toLowerCase().split("-")[0] === base);
    if (hit) return hit;
  }
  return null;
}

export function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [offer, setOffer] = useState<LanguageOption | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const code = currentLanguage();
    setLang(code);
    if (code !== "en") {
      loadGoogleTranslate();
      return;
    }
    // First visit from a browser set to another language: offer to translate.
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {}
    const suggestion = dismissed ? null : browserLanguage();
    if (!suggestion) return;
    const timer = window.setTimeout(() => setOffer(suggestion), 2500);
    return () => window.clearTimeout(timer);
  }, []);

  function dismissOffer() {
    setOffer(null);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {}
  }

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  function choose(code: string) {
    setOpen(false);
    setOffer(null);
    if (code === lang) return;
    setLanguageCookie(code);
    // Show instant splash backdrop before full reload so the site restarts cleanly
    // from the Loading Screen in the newly selected language.
    document.documentElement.classList.add("ga-splash-boot");
    window.location.reload();
  }

  const current = LANGUAGES.find((l) => l.code === lang);

  return (
    <div className="ga-lang notranslate" translate="no" ref={box}>
      <button
        type="button"
        className="ga-lang-btn"
        aria-label="Change language"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
      >
        <Globe />
        <span>{(current?.code ?? "en").split("-")[0].toUpperCase()}</span>
      </button>
      {open && (
        <ul className="ga-lang-menu" role="listbox" aria-label="Languages">
          {LANGUAGES.map((l) => (
            <li key={l.code} role="option" aria-selected={l.code === lang}>
              <button type="button" onClick={() => choose(l.code)}>
                <span>{l.label}</span>
                {l.code === lang && <Check />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {offer && createPortal(
        <div className="ga-lang-offer notranslate" translate="no" role="dialog" aria-label="Translate this website">
          <button type="button" className="ga-lang-offer-x" aria-label="Close" onClick={dismissOffer}>
            <X />
          </button>
          <p className="ga-lang-offer-title">Read this website in {offer.label}?</p>
          <p className="ga-lang-offer-text">Translate the page automatically with Google Translate.</p>
          <div className="ga-lang-offer-actions">
            <button type="button" className="ga-lang-offer-go" onClick={() => choose(offer.code)}>
              <Globe /> Translate with Google
            </button>
            <button type="button" className="ga-lang-offer-no" onClick={dismissOffer}>
              No thanks
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
