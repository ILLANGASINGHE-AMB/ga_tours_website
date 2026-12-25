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

/** Returns the raw price string for Local or Foreign customers (Foreign falls back to Local if unset). */
export function getVehiclePriceRaw(
  vehicle: Pick<Vehicle, "startingPrice" | "startingPriceForeign">,
  customerType: CustomerType
): string {
  if (customerType === "foreign") {
    return vehicle.startingPriceForeign?.trim() || vehicle.startingPrice?.trim() || "";
  }
  return vehicle.startingPrice?.trim() || "";
}

/** True when a vehicle has an explicitly configured Foreign price that differs from its Local price. */
export function hasDistinctForeignPrice(
  vehicle: Pick<Vehicle, "startingPrice" | "startingPriceForeign">
): boolean {
  const foreign = (vehicle.startingPriceForeign ?? "").trim();
  if (!foreign) return false;
  return foreign.toLowerCase() !== (vehicle.startingPrice ?? "").trim().toLowerCase();
}

export function customerTypeLabel(type: CustomerType): string {
  return type === "foreign" ? "Foreign" : "Local";
}
