import type { Vehicle } from "@/types/cms";

export type CustomerType = "local" | "foreign";

export interface ParsedPrice {
  amount: number;
  currency: string;
}

/** Detect currency prefix/suffix and parse a numeric rate, returning null for quotes or blank values. */
export function parseVehiclePrice(
  raw: string | undefined,
  fallbackCurrency = "LKR"
): ParsedPrice | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  if (/custom\s*quote|quotation|on\s*request|request/i.test(text)) return null;

  let currency = fallbackCurrency.trim() || "LKR";
  if (/\$|\bUSD\b/i.test(text)) currency = "USD";
  else if (/€|\bEUR\b/i.test(text)) currency = "EUR";
  else if (/£|\bGBP\b/i.test(text)) currency = "GBP";
  else if (/\bLKR\b|\bRs\.?/i.test(text)) currency = "LKR";

  const numMatch = text.match(/\d[\d,]*(?:\.\d{1,2})?/);
  if (!numMatch) return null;
  const amount = Number(numMatch[0].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return { amount, currency };
}

export function formatPriceAmount(amount: number, currency: string): string {
  const hasDecimals = Math.abs(amount - Math.round(amount)) > 0.001;
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  return `${currency} ${formatted}`;
}

/** Returns the raw price string for Local or Foreign customers (falls back to whichever is configured). */
export function getVehiclePriceRaw(
  vehicle: Pick<Vehicle, "startingPrice" | "startingPriceForeign">,
  customerType: CustomerType
): string {
  if (customerType === "foreign") {
    return vehicle.startingPriceForeign?.trim() || vehicle.startingPrice?.trim() || "";
  }
  return vehicle.startingPrice?.trim() || vehicle.startingPriceForeign?.trim() || "";
}

/** True when a vehicle has both Local and Foreign prices configured with distinct values. */
export function hasDistinctForeignPrice(
  vehicle: Pick<Vehicle, "startingPrice" | "startingPriceForeign">
): boolean {
  const local = (vehicle.startingPrice ?? "").trim();
  const foreign = (vehicle.startingPriceForeign ?? "").trim();
  if (!local || !foreign) return false;
  return foreign.toLowerCase() !== local.toLowerCase();
}

export interface PriceEntry {
  label?: "Local" | "Foreign" | "Local & Foreign";
  text: string;
  parsed: ParsedPrice | null;
}

/**
 * Returns both labeled prices when both Local and Foreign are configured and distinct;
 * when only one is configured, returns it labeled with its type ("Local" or "Foreign");
 * when both are configured with the same value, labels it "Local & Foreign".
 */
export function getDisplayPrices(
  vehicle: Pick<Vehicle, "startingPrice" | "startingPriceForeign">,
  fallbackCurrency = "LKR"
): PriceEntry[] {
  const localRaw = (vehicle.startingPrice ?? "").trim();
  const foreignRaw = (vehicle.startingPriceForeign ?? "").trim();
  const localParsed = parseVehiclePrice(localRaw, fallbackCurrency);
  const foreignParsed = parseVehiclePrice(foreignRaw, fallbackCurrency);

  if (localRaw && foreignRaw) {
    if (localRaw.toLowerCase() !== foreignRaw.toLowerCase()) {
      return [
        {
          label: "Local",
          text: localParsed ? formatPriceAmount(localParsed.amount, localParsed.currency) : localRaw,
          parsed: localParsed,
        },
        {
          label: "Foreign",
          text: foreignParsed ? formatPriceAmount(foreignParsed.amount, foreignParsed.currency) : foreignRaw,
          parsed: foreignParsed,
        },
      ];
    }
    return [
      {
        label: "Local & Foreign",
        text: localParsed ? formatPriceAmount(localParsed.amount, localParsed.currency) : localRaw,
        parsed: localParsed,
      },
    ];
  }

  if (localRaw) {
    return [
      {
        label: "Local",
        text: localParsed ? formatPriceAmount(localParsed.amount, localParsed.currency) : localRaw,
        parsed: localParsed,
      },
    ];
  }

  if (foreignRaw) {
    return [
      {
        label: "Foreign",
        text: foreignParsed ? formatPriceAmount(foreignParsed.amount, foreignParsed.currency) : foreignRaw,
        parsed: foreignParsed,
      },
    ];
  }

  return [];
}

export function customerTypeLabel(type: CustomerType): string {
  return type === "foreign" ? "Foreign" : "Local";
}
