/**
 * Every fixed picture on the site that the admin can swap (logos, page illustrations, vehicle cutouts, videos…).
 * Each entry has a stable key, the file the site ships with, and where it shows up.
 * Admin overrides live in siteContent.images (draft/publish like the rest of the content);
 * anything not overridden falls back to `fallback` here.
 */

export type SiteImageKind = "image" | "video";

export interface SiteImageDef {
  key: string;
  label: string;
  group: string;
  fallback: string;
  kind: SiteImageKind;
  /** Where it appears, shown under the picture in the admin. */
  hint?: string;
  /** Preview shape in the admin. */
  aspect?: string;
}

const img = (key: string, group: string, label: string, fallback: string, hint?: string, aspect?: string): SiteImageDef =>
  ({ key, group, label, fallback, kind: "image", hint, aspect });
const vid = (key: string, group: string, label: string, fallback: string, hint?: string): SiteImageDef =>
  ({ key, group, label, fallback, kind: "video", hint });

export const IMAGE_GROUPS = [
  "Logos & sharing",
  "Home scroll story",
  "Vehicle cutouts",
  "Rent a Car page",
  "Tourism page",
  "Weddings & Events page",
  "Contact form illustrations",
] as const;

const G_LOGO = IMAGE_GROUPS[0];
const G_STORY = IMAGE_GROUPS[1];
const G_CUT = IMAGE_GROUPS[2];
const G_RENT = IMAGE_GROUPS[3];
const G_TOUR = IMAGE_GROUPS[4];
const G_EVENT = IMAGE_GROUPS[5];
const G_CONTACT = IMAGE_GROUPS[6];

const VEHICLES: [slug: string, name: string, cutoutPath: string][] = [
  ["suzuki-wagon-r-01", "Suzuki Wagon R 01", "/images/rent-a-car/suzuki-wagon-r-01-cutout.webp"],
  ["suzuki-wagon-r-02", "Suzuki Wagon R 02", "/images/rent-a-car/suzuki-wagon-r-02-cutout.webp"],
  ["toyota-hiace", "Toyota HiAce", "/images/tourism/toyota-hiace-cutout.webp"],
  ["toyota-aqua", "Toyota Aqua", "/images/tourism/toyota-aqua-cutout.webp"],
  ["mercedes-benz-sedan", "Mercedes-Benz Sedan", "/images/events/mercedes-benz-sedan-cutout.webp"],
  ["toyota-prado", "Toyota Prado", "/images/events/toyota-prado-cutout.webp"],
];

const TOURISM_SERVICES: [string, string][] = [
  ["Airport Transfers", "/images/toyota-aqua.jpg"],
  ["Hotel Transfers", "/images/destinations/hero/galle-fort.webp"],
  ["Private Day Tours", "/images/destinations/destinations/kandy-temple.webp"],
  ["Family Trips", "/images/toyota-hiace.jpg"],
  ["Multi-Day Tours", "/images/tourism-highlands.jpg"],
  ["Island-Wide Transport", "/images/destinations/hero/sigiriya.webp"],
];

const TOURISM_EXPLORE: [string, string][] = [
  ["Sigiriya", "/images/destinations/destinations/sigiriya.webp"],
  ["Ella", "/images/destinations/destinations/nine-arch-bridge.webp"],
  ["Kandy", "/images/destinations/destinations/kandy-temple.webp"],
  ["Galle", "/images/destinations/destinations/galle-fort.webp"],
  ["Nuwara Eliya", "/images/destinations/destinations/nuwara-eliya.webp"],
  ["Mirissa", "/images/destinations/destinations/mirissa-beach.webp"],
  ["Yala", "/images/destinations/destinations/yala-national-park.webp"],
];

const EVENT_OCCASIONS: [string, string][] = [
  ["Wedding Car Hire", "/images/mercedes-benz-sedan.jpg"],
  ["Bridal Transport", "/images/home-hero/weddings-events.webp"],
  ["Photography Transport", "/images/toyota-prado.jpg"],
  ["Corporate Events", "/images/home-hero/full-fleet.webp"],
  ["VIP Transport", "/images/destinations/hero/galle-fort.webp"],
  ["Special Occasions", "/images/destinations/destinations/mirissa-beach.webp"],
];

const CONTACT: [string, string][] = [
  ["service", "Service step"],
  ["destination", "Destination step"],
  ["passengers", "Passengers step"],
  ["dates", "Dates step"],
  ["vehicle-compact", "Compact vehicle"],
  ["vehicle-sedan", "Sedan vehicle"],
  ["vehicle-suv", "SUV vehicle"],
  ["vehicle-luxury", "Luxury vehicle"],
  ["location", "Pickup location step"],
  ["wedding", "Wedding step"],
  ["name", "Name step"],
  ["contact", "Contact details step"],
  ["review", "Review step"],
  ["success", "Inquiry sent"],
];

export const SITE_IMAGES: SiteImageDef[] = [
  img("headerLogo", G_LOGO, "Header logo", "/images/ga-tours-logo-header.webp", "Top navigation bar on every page.", "aspect-[8/3]"),
  img("footerLogo", G_LOGO, "Footer logo", "/images/ga-tours-logo.webp", "Large logo at the bottom of every page, and in structured data for Google.", "aspect-[2/1]"),
  img("adminLogo", G_LOGO, "Admin panel logo", "/images/ga-tours-logo.webp", "Admin sign-in screen and sidebar.", "aspect-[2/1]"),
  img("shareImage", G_LOGO, "Link-sharing picture", "/images/og-preview.jpg", "Shown when the site is shared on WhatsApp, Facebook, Google… (used when the home page SEO has no picture of its own).", "aspect-video"),

  img("trainPoster", G_STORY, "Train poster picture", "/images/sri-lanka-train-poster.webp", "Shown while the train video loads, and for visitors who save data.", "aspect-video"),
  vid("trainVideoHd", G_STORY, "Train video (computer)", "/videos/sri-lanka-train-aerial.mp4", "Full-quality video on computers."),
  vid("trainVideoSd", G_STORY, "Train video (small screens)", "/videos/sri-lanka-train-aerial-720p.mp4", "Lighter video for tablets and data-saver mode."),
  vid("trainVideoMobile", G_STORY, "Train video (phones)", "/videos/sri-lanka-train-aerial-mobile.mp4", "Portrait video for phones."),
  img("cloudBank", G_STORY, "Cloud texture", "/images/ga-cloud-bank.webp", "Drifting clouds over the home hero and scroll story. Use a grey/white cloud picture.", "aspect-video"),

  ...VEHICLES.map(([slug, name, cutoutPath]) =>
    img(`cutout-${slug}`, G_CUT, name, cutoutPath, "Transparent-background picture used on the fleet, vehicle, rent-a-car, tourism and events pages. WebP or PNG works best.", "aspect-[16/9]")
  ),

  img("rentWagon1", G_RENT, "Wagon R 01 photo", "/images/suzuki-wagon-r-01.jpg", "Vehicle showcase on the Rent a Car page."),
  img("rentWagon2", G_RENT, "Wagon R 02 photo", "/images/suzuki-wagon-r-02.jpg", "Vehicle showcase on the Rent a Car page."),
  img("rentHero", G_RENT, "Closing banner picture", "/images/home-hero/rent-a-car.webp", "Large picture near the bottom of the Rent a Car page.", "aspect-video"),

  ...TOURISM_SERVICES.map(([title, fallback], i) =>
    img(`tourismService${i + 1}`, G_TOUR, `Service: ${title}`, fallback, "Service card on the Tourism page.")
  ),
  ...TOURISM_EXPLORE.map(([name, fallback], i) =>
    img(`tourismExplore${i + 1}`, G_TOUR, `Explore: ${name}`, fallback, "“Explore Sri Lanka” card on the Tourism page.")
  ),

  ...EVENT_OCCASIONS.map(([title, fallback], i) =>
    img(`eventOccasion${i + 1}`, G_EVENT, `Occasion: ${title}`, fallback, "Occasion card on the Weddings & Events page.")
  ),

  ...CONTACT.map(([k, label]) =>
    img(`contact-${k}`, G_CONTACT, label, `/images/contact-3d/${k}.webp`, "3D illustration beside the inquiry form.", "aspect-square")
  ),
];

export const SITE_IMAGE_KEYS = new Set(SITE_IMAGES.map((d) => d.key));
const FALLBACKS: Record<string, string> = Object.fromEntries(SITE_IMAGES.map((d) => [d.key, d.fallback]));

export type SiteImageOverrides = Record<string, string> | undefined | null;

/** The picture for a key: the admin's choice if there is one, otherwise the one the site ships with. */
export function resolveSiteImage(overrides: SiteImageOverrides, key: string): string {
  return overrides?.[key] || FALLBACKS[key] || "";
}

/** Cutout for a vehicle slug. Unknown slugs (vehicles the admin added) use their own photo. */
export function resolveCutout(overrides: SiteImageOverrides, slug: string, fallback: string): string {
  const key = `cutout-${slug}`;
  return SITE_IMAGE_KEYS.has(key) ? resolveSiteImage(overrides, key) : fallback;
}
