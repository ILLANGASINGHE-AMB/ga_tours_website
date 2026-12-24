"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Globe, X } from "lucide-react";

/**
 * Google Translate, wrapped in our own language menu.
 *  - English is the original language: choosing it removes the translation.
 *  - Any other language sets Google's `googtrans` cookie and reloads, so the page is
 *    translated from the first paint and the choice is remembered on every page.
 *  - The Google script is only downloaded once a visitor picks a language.
 * Edit LANGUAGES to add or remove languages (codes: https://cloud.google.com/translate/docs/languages).
 */
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "si", label: "සිංහල" },
  { code: "ta", label: "தமிழ்" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "ru", label: "Русский" },
  { code: "zh-CN", label: "中文" },
  { code: "ja", label: "日本語" },
  { code: "hi", label: "हिन्दी" },
  { code: "ar", label: "العربية" },
  { code: "es", label: "Español" },
  { code: "it", label: "Italiano" },
] as const;

const COOKIE = "googtrans";
const SCRIPT_ID = "ga-google-translate";
const DISMISSED_KEY = "ga-translate-prompt-dismissed";

/** The supported language that matches the visitor's browser language, or null (English or unsupported). */
function browserLanguage(): (typeof LANGUAGES)[number] | null {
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

declare global {
  interface Window {
    google?: { translate?: { TranslateElement: new (options: object, id: string) => unknown } };
    gaTranslateInit?: () => void;
  }
}

function currentLanguage(): string {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]+\/([^;]+)/);
  const code = match ? decodeURIComponent(match[1]) : "en";
  return LANGUAGES.some((l) => l.code === code) ? code : "en";
}

function writeCookie(value: string, maxAge: number) {
  const base = `${COOKIE}=${value}; path=/; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = base;
  // Google also writes the cookie for the bare domain; clear/set that one too.
  const host = location.hostname;
  if (host.includes(".")) document.cookie = `${base}; domain=.${host.replace(/^www\./, "")}`;
}

/**
 * Google swaps text nodes for <font> wrappers, which can make React throw when it later removes
 * or moves a node it still thinks is there. These two guards make React ignore that case.
 */
function protectReactFromTranslation() {
  const w = window as unknown as { __gaTranslateGuard?: boolean };
  if (w.__gaTranslateGuard) return;
  w.__gaTranslateGuard = true;
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return node;
    return insert.call(this, node, ref) as T;
  };
}

function loadGoogleTranslate() {
  if (document.getElementById(SCRIPT_ID)) return;
  window.gaTranslateInit = () => {
    const api = window.google?.translate;
    if (!api) return;
    new api.TranslateElement(
      {
        pageLanguage: "en",
        includedLanguages: LANGUAGES.filter((l) => l.code !== "en").map((l) => l.code).join(","),
        autoDisplay: false,
      },
      "google_translate_element",
    );
  };
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = "https://translate.google.com/translate_a/element.js?cb=gaTranslateInit";
  document.body.appendChild(script);
}

export function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [offer, setOffer] = useState<(typeof LANGUAGES)[number] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const code = currentLanguage();
    setLang(code);
    if (code !== "en") {
      protectReactFromTranslation();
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
    if (code === lang) return;
    if (code === "en") writeCookie("", 0);
    else writeCookie(`/en/${code}`, 60 * 60 * 24 * 365);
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
      {/* Google's widget mounts here; it stays hidden because we show our own menu. */}
      <div id="google_translate_element" hidden />
    </div>
  );
}
