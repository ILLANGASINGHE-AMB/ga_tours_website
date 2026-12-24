/** Swatch (colour dot) for a vehicle: the colour picked in the admin, else a guess from the colour name. */

const NAMED: [string, string][] = [
  ["pearl white", "#f7f5ef"],
  ["white", "#f4f2ec"],
  ["silver", "#b9bec4"],
  ["grey", "#8d9298"],
  ["gray", "#8d9298"],
  ["graphite", "#4a4f55"],
  ["charcoal", "#3b3f44"],
  ["black", "#1c1c1e"],
  ["red", "#b3261e"],
  ["maroon", "#6d1f2b"],
  ["burgundy", "#6d1f2b"],
  ["orange", "#d9822b"],
  ["yellow", "#e3b93c"],
  ["gold", "#c5a24d"],
  ["champagne", "#d8c7a3"],
  ["beige", "#d9cdb4"],
  ["cream", "#eee3c8"],
  ["brown", "#6b4a32"],
  ["bronze", "#8c6a3f"],
  ["green", "#3f6b4a"],
  ["teal", "#2f7f82"],
  ["blue", "#2d4f86"],
  ["navy", "#1f2f55"],
  ["purple", "#5b3f7f"],
  ["pink", "#d98aa3"],
];

const NEUTRAL = "#c9c4ba";
const HEX = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string | undefined): value is string {
  return Boolean(value && HEX.test(value));
}

/** `override` = colour picked in the admin (specs.swatch); `colorName` = specs.color text. */
export function swatchFor(colorName: string | undefined, override?: string): string {
  if (isHexColor(override)) return override;
  const name = (colorName ?? "").toLowerCase();
  for (const [word, hex] of NAMED) if (name.includes(word)) return hex;
  return NEUTRAL;
}
