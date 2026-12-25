import type { Metadata } from "next";
import { parseVehiclePrice } from "@/lib/pricing";
import { getPublicData } from "@/lib/store";
import type { SeoEntry, ServiceSlug } from "@/types/cms";

export const SITE_URL = "https://www.gatoursandrentacar.com";
export const SITE_NAME = "GA Tours and Rent a Car";
export const SQUARE_LOGO_PATH = "/images/ga-tours-logo-square.png";
export const DEFAULT_OG_IMAGE = "/images/og-preview.jpg";

export interface PageSeoMeta {
  title: string;
  description: string;
  ogImage?: string;
}

/**
 * Default SEO metadata emphasizing Rent a Car services across Sri Lanka
 * without naming specific vehicle models.
 */
export const DEFAULT_PAGE_SEO: Record<string, PageSeoMeta> = {
  "/": {
    title: "GA Tours and Rent a Car | Car Rental & Tours in Sri Lanka",
    description:
      "Official GA Tours and Rent a Car. Reliable self-drive & chauffeur car rental in Ambalangoda, Galle & Sri Lanka. Airport transfers, tours & wedding cars.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/rent-a-car": {
    title: "Rent a Car Sri Lanka | Self-Drive & Chauffeur — GA Tours",
    description:
      "Book reliable self-drive or chauffeur-driven rent a car services across Sri Lanka. Daily, weekly & monthly rentals from Ambalangoda, Galle & Colombo.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/tourism": {
    title: "Private Tours & Airport Transfers Sri Lanka | GA Tours",
    description:
      "Private driver tours, CMB airport transfers, hotel pickups & custom day trips across Sri Lanka. Comfortable vehicles & fast WhatsApp booking.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/wedding-and-events": {
    title: "Wedding Car Hire & Event Transport Sri Lanka | GA Tours",
    description:
      "Luxury wedding car hire, bridal transport, chauffeur service, VIP travel & corporate event transportation across Sri Lanka. Request a tailored quote.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/our-fleet": {
    title: "Rental Fleet | Cars, SUVs, Vans & Wedding Cars — GA Tours",
    description:
      "Explore GA Tours and Rent a Car vehicles available for self-drive rentals, private Sri Lanka tours, airport transfers, weddings & corporate events.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/about": {
    title: "About GA Tours and Rent a Car | Sri Lanka Car Rental",
    description:
      "Learn about GA Tours and Rent a Car in Ambalangoda & Galle — reliable car rental, private tours, airport transfers & event transport across Sri Lanka.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/destinations": {
    title: "Sri Lanka Tour Destinations | Private Car Hire — GA Tours",
    description:
      "Explore Sigiriya, Ella, Kandy, Galle, Nuwara Eliya, Mirissa & Yala with private car hire, hotel transfers & custom sightseeing across Sri Lanka.",
    ogImage: "/images/destinations/destinations/sigiriya.webp",
  },
  "/gallery": {
    title: "Gallery | Rent a Car, Tours & Events — GA Tours Sri Lanka",
    description:
      "Browse photos of GA Tours and Rent a Car services — well-maintained rental vehicles, Sri Lanka tourism journeys, weddings & executive events.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/feedback": {
    title: "Customer Reviews | GA Tours and Rent a Car Sri Lanka",
    description:
      "Read verified reviews from customers who booked car rentals, private tours, airport transfers & wedding transport with GA Tours and Rent a Car.",
    ogImage: DEFAULT_OG_IMAGE,
  },
  "/contact": {
    title: "Contact GA Tours and Rent a Car | Book in Sri Lanka",
    description:
      "Contact GA Tours and Rent a Car in Ambalangoda by phone, WhatsApp or form to book self-drive rentals, airport pickups, tours & event transport.",
    ogImage: DEFAULT_OG_IMAGE,
  },
};

const LEGACY_MODEL_PATTERN =
  /\b(suzuki|wagon\s*r|toyota\s*hiace|hiace|toyota\s*aqua|\baqua\b|mercedes(?:-benz)?|toyota\s*prado|\bprado\b|all\s*6\s*vehicles)\b/i;

const LEGACY_EXACT_TITLES = new Set([
  "GA Tours | Vehicle Rental, Tourism & Wedding Hire in Sri Lanka",
  "About Us | GA Tours Sri Lanka",
  "Contact Us | GA Tours Sri Lanka",
  "Destinations | GA Tours Sri Lanka",
  "Gallery | Vehicles, Tours & Events — GA Tours",
  "Customer Feedback & Reviews | GA Tours",
]);

function isLegacySeoText(value: string | undefined): boolean {
  if (!value || !value.trim()) return true;
  if (LEGACY_EXACT_TITLES.has(value.trim())) return true;
  return LEGACY_MODEL_PATTERN.test(value);
}

/**
 * Resolves page SEO metadata from the CMS while automatically upgrading stale
 * seeded entries (wrong domain, vehicle-model-heavy snippets, or old generic titles).
 */
export function resolvePageSeo(
  path: string,
  seoEntries: SeoEntry[],
  alternatePaths: string[] = []
): PageSeoMeta & { ogImage: string } {
  const defaults = DEFAULT_PAGE_SEO[path] || {
    title: SITE_NAME,
    description: DEFAULT_PAGE_SEO["/"].description,
    ogImage: DEFAULT_OG_IMAGE,
  };
  const matchPaths = [path, ...alternatePaths];
  const entry = seoEntries.find((s) => matchPaths.includes(s.path));
  const isLegacyCanonical = Boolean(entry?.canonicalUrl && /gatours\.lk/i.test(entry.canonicalUrl));

  const title =
    entry && !isLegacyCanonical && !isLegacySeoText(entry.title)
      ? entry.title
      : defaults.title;

  const description =
    entry && !isLegacyCanonical && !isLegacySeoText(entry.description)
      ? entry.description
      : defaults.description;

  const rawOg = entry?.ogImage;
  const ogImage =
    !rawOg ||
    rawOg === "/images/hero-sri-lanka.jpg" ||
    rawOg === "/images/home-hero/full-fleet.webp"
      ? defaults.ogImage || DEFAULT_OG_IMAGE
      : rawOg;

  return { title, description, ogImage };
}

/** Returns true for real social profile URLs, excluding bare placeholder domains like https://instagram.com. */
export function isRealProfileUrl(url: string | undefined): url is string {
  if (!url || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return cleanPath.length > 0 || parsed.search.length > 0;
  } catch {
    return false;
  }
}

export function absoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return SITE_URL;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function buildBreadcrumbNode(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    ...buildBreadcrumbNode(items),
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const SERVICE_SEO_LABELS: Record<string, string> = {
  "rent-a-car": "Rent a Car",
  tourism: "Tourism Transport",
  "wedding-and-events": "Wedding & Event Hire",
};

export function buildSocialMetadata({
  title,
  description,
  url,
  image,
  imageAlt,
}: {
  title: string;
  description: string;
  url: string;
  image?: string;
  imageAlt?: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const ogImage = image || DEFAULT_OG_IMAGE;
  const isDefaultOg = ogImage === DEFAULT_OG_IMAGE;
  const fullImageUrl = absoluteUrl(ogImage);
  const alt = imageAlt || `${title} — ${SITE_NAME}`;

  return {
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url,
      title,
      description,
      images: [
        {
          url: ogImage,
          secureUrl: fullImageUrl,
          alt,
          ...(isDefaultOg ? { width: 1200, height: 630, type: "image/jpeg" } : {}),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export function buildVehiclePriceOffer(
  startingPrice: string | undefined,
  url: string,
  sellerId: string
): Record<string, unknown> | undefined {
  const parsed = parseVehiclePrice(startingPrice || "");
  if (!parsed || parsed.amount <= 0) return undefined;
  return {
    "@type": "Offer",
    price: parsed.amount,
    priceCurrency: parsed.currency,
    availability: "https://schema.org/InStock",
    url,
    seller: { "@id": sellerId },
  };
}

export async function generateVehicleMetadata(
  service: ServiceSlug,
  slug: string
): Promise<Metadata> {
  const data = await getPublicData();
  const vehicle =
    data.vehicles.find((v) => v.service === service && v.slug === slug) ||
    data.vehicles.find((v) => v.slug === slug);

  if (!vehicle) {
    return {
      title: "Vehicle Not Found | GA Tours and Rent a Car",
      robots: { index: false, follow: false },
    };
  }

  const serviceLabel = SERVICE_SEO_LABELS[service] || "Vehicle Hire";
  const canonicalPath = `/${vehicle.service}/${vehicle.slug}`;
  const title = `${vehicle.name} | ${serviceLabel} Sri Lanka — GA Tours`;
  const description =
    vehicle.tagline ||
    vehicle.description ||
    `Book the ${vehicle.name} with GA Tours and Rent a Car for ${serviceLabel.toLowerCase()} across Sri Lanka.`;
  const ogImage = vehicle.image || DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    ...buildSocialMetadata({
      title,
      description,
      url: canonicalPath,
      image: ogImage,
      imageAlt: `${vehicle.name} — GA Tours and Rent a Car Sri Lanka`,
    }),
  };
}
