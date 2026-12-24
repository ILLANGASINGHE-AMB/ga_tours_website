import type { Metadata } from "next";
import { getPublicData } from "@/lib/store";
import type { ServiceSlug } from "@/types/cms";

export const SITE_URL = "https://www.gatoursandrentacar.com";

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
      title: "Vehicle Not Found | GA Tours",
      robots: { index: false, follow: false },
    };
  }

  const serviceLabel = SERVICE_SEO_LABELS[service] || "Vehicle Hire";
  const canonicalPath = `/${vehicle.service}/${vehicle.slug}`;
  const title = `${vehicle.name} | ${serviceLabel} Sri Lanka — GA Tours`;
  const description =
    vehicle.tagline ||
    vehicle.description ||
    `Book the ${vehicle.name} with GA Tours for ${serviceLabel.toLowerCase()} across Sri Lanka.`;
  const ogImage = vehicle.image || "/images/og-preview.jpg";

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      type: "website",
      images: [
        {
          url: ogImage,
          alt: `${vehicle.name} — GA Tours Sri Lanka`,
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
