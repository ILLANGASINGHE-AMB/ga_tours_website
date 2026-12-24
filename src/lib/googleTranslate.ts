/**
 * Shared client-side helpers for Google Translate integration.
 * Used by both LoadingSplash (so translated reloads start in the selected language
 * from the Loading Screen) and LanguageSwitcher (menu + first-visit prompt).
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

export type LanguageOption = (typeof LANGUAGES)[number];

const COOKIE = "googtrans";
const SCRIPT_ID = "ga-google-translate";
const WIDGET_ID = "google_translate_element";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement: new (options: object, id: string) => unknown;
      };
    };
    gaTranslateInit?: () => void;
    __gaTranslateGuard?: boolean;
  }
}

export function currentLanguage(): string {
  if (typeof document === "undefined") return "en";
  const matches = document.cookie.matchAll(/(?:^|;\s*)googtrans=\/[^/]+\/([^;]+)/g);
  for (const match of matches) {
    const code = decodeURIComponent(match[1]);
    if (LANGUAGES.some((l) => l.code === code)) return code;
  }
  return "en";
}

function clearLanguageCookies() {
  const expired = `${COOKIE}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  document.cookie = expired;
  const host = location.hostname;
  if (host.includes(".")) {
    const bare = host.replace(/^www\./, "");
    document.cookie = `${expired}; domain=${host}`;
    document.cookie = `${expired}; domain=.${host}`;
    document.cookie = `${expired}; domain=${bare}`;
    document.cookie = `${expired}; domain=.${bare}`;
  }
}

export function setLanguageCookie(code: string) {
  clearLanguageCookies();
  if (code === "en") return;
  const value = `/en/${code}`;
  const base = `${COOKIE}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  document.cookie = base;
  // Google also reads/writes the cookie on the bare domain; set that one too.
  const host = location.hostname;
  if (host.includes(".")) {
    document.cookie = `${base}; domain=.${host.replace(/^www\./, "")}`;
  }
}

/**
 * Google swaps text nodes for <font> wrappers, which can make React throw when it later removes
 * or moves a node it still thinks is there. These two guards make React ignore that case.
 */
export function protectReactFromTranslation() {
  if (typeof window === "undefined" || window.__gaTranslateGuard) return;
  window.__gaTranslateGuard = true;
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    node: T,
    ref: Node | null,
  ): T {
    if (ref && ref.parentNode !== this) return node;
    return insert.call(this, node, ref) as T;
  };
}

function ensureWidgetContainer() {
  if (document.getElementById(WIDGET_ID)) return;
  const el = document.createElement("div");
  el.id = WIDGET_ID;
  el.hidden = true;
  document.body.appendChild(el);
}

export function loadGoogleTranslate() {
  if (typeof document === "undefined") return;
  protectReactFromTranslation();
  ensureWidgetContainer();
  if (document.getElementById(SCRIPT_ID)) return;

  window.gaTranslateInit = () => {
    const api = window.google?.translate;
    if (!api) return;
    ensureWidgetContainer();
    new api.TranslateElement(
      {
        pageLanguage: "en",
        includedLanguages: LANGUAGES.filter((l) => l.code !== "en")
          .map((l) => l.code)
          .join(","),
        autoDisplay: false,
      },
      WIDGET_ID,
    );
  };

  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = "https://translate.google.com/translate_a/element.js?cb=gaTranslateInit";
  document.body.appendChild(script);
}

export function isDocumentTranslated(): boolean {
  if (typeof document === "undefined") return false;
  const cl = document.documentElement.classList;
  return cl.contains("translated-ltr") || cl.contains("translated-rtl");
}

/**
 * Waits until Google Translate has translated the Loading Screen DOM (or a fail-safe timeout fires)
 * so the Loading Screen starts already displaying the chosen language without flashing English.
 */
export function waitForSplashTranslation(
  overlayEl: HTMLElement,
  onReady: () => void,
  maxWaitMs = 2500,
): () => void {
  let done = false;
  let settleTimer: number | undefined;
  let fallbackTimer: number | undefined;
  const initialText = (overlayEl.textContent || "").trim();

  const finish = () => {
    if (done) return;
    done = true;
    cleanup();
    onReady();
  };

  const scheduleSettle = (delayMs: number) => {
    if (done) return;
    if (settleTimer) window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(finish, delayMs);
  };

  const check = () => {
    if (done) return;
    const hasFontNodes = overlayEl.querySelector("font") !== null;
    const textChanged = (overlayEl.textContent || "").trim() !== initialText;
    if (hasFontNodes || textChanged) {
      // Debounce briefly so all sibling text nodes in the splash finish translating together.
      scheduleSettle(180);
      return;
    }
    if (isDocumentTranslated() && !settleTimer) {
      scheduleSettle(400);
    }
  };

  const overlayObserver = new MutationObserver(check);
  overlayObserver.observe(overlayEl, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  const htmlObserver = new MutationObserver(check);
  htmlObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  fallbackTimer = window.setTimeout(finish, maxWaitMs);
  check();

  function cleanup() {
    overlayObserver.disconnect();
    htmlObserver.disconnect();
    if (settleTimer) window.clearTimeout(settleTimer);
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
  }

  return () => {
    done = true;
    cleanup();
  };
}
