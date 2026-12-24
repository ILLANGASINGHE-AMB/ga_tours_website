import type { DestinationEntry } from "@/types/cms";
import { buildWhatsAppUrl } from "@/lib/utils";

const SITE_URL = "https://www.gatoursandrentacar.com";

export interface DestinationTripOptions {
  travelDate?: string;
  returnDate?: string;
  passengers?: number;
}

function formatReadableDate(isoDate?: string): string {
  if (!isoDate) return "";
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function buildDestinationWhatsAppMessage(
  destination: Pick<
    DestinationEntry,
    "slug" | "name" | "area" | "description" | "highlights" | "nearby"
  >,
  options: DestinationTripOptions = {},
): string {
  const travel = formatReadableDate(options.travelDate);
  const ret = formatReadableDate(options.returnDate);
  const passengers =
    typeof options.passengers === "number" && options.passengers > 0
      ? options.passengers
      : undefined;

  const lines = [
    `Hello GA Tours, I would like to request a trip to ${destination.name}.`,
    "",
    `Destination: ${destination.name}`,
    destination.area ? `Location: ${destination.area}, Sri Lanka` : "",
    travel ? `Travel Date: ${travel}` : "",
    ret ? `Return Date: ${ret}` : "",
    passengers
      ? `Passengers: ${passengers} ${passengers === 1 ? "person" : "people"}`
      : "",
    destination.highlights?.length
      ? `Highlights: ${destination.highlights.join(", ")}`
      : "",
    destination.nearby?.length
      ? `Nearby Attractions: ${destination.nearby.join(", ")}`
      : "",
    destination.description ? `Details: ${destination.description}` : "",
    destination.slug ? `Page: ${SITE_URL}/destinations/${destination.slug}` : "",
    "",
    "Please share vehicle options, itinerary details, and pricing for this trip.",
  ];

  return lines.filter((line, idx, arr) => {
    if (line !== "") return true;
    return idx > 0 && arr[idx - 1] !== "";
  }).join("\n");
}

export function buildDestinationWhatsAppUrl(
  phone: string,
  destination: Pick<
    DestinationEntry,
    "slug" | "name" | "area" | "description" | "highlights" | "nearby"
  >,
  options: DestinationTripOptions = {},
): string {
  const message = buildDestinationWhatsAppMessage(destination, options);
  return buildWhatsAppUrl(phone, message);
}

export function buildDestinationQuestionWhatsAppUrl(
  phone: string,
  destination: Pick<DestinationEntry, "slug" | "name" | "area">,
): string {
  const lines = [
    `Hello GA Tours, I have a question about visiting ${destination.name}.`,
    "",
    `Destination: ${destination.name}`,
    destination.area ? `Location: ${destination.area}, Sri Lanka` : "",
    destination.slug ? `Page: ${SITE_URL}/destinations/${destination.slug}` : "",
  ].filter(Boolean);

  return buildWhatsAppUrl(phone, lines.join("\n"));
}
