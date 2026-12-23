export interface HeroStatItem {
  id: string;
  target: number;
  decimals?: number;
  useGrouping?: boolean;
  suffix?: string;
  caption: string;
}

/**
 * Editable configuration for the GA Tours homepage hero statistics & trust bar.
 * Update target values, suffixes, or captions here as business metrics grow.
 */
export const HERO_STATS: readonly HeroStatItem[] = [
  {
    id: "fleet",
    target: 50,
    suffix: "+",
    caption: "Vehicles in Our Fleet",
  },
  {
    id: "rating",
    target: 4.9,
    decimals: 1,
    suffix: "/5",
    caption: "Customer Rating",
  },
  {
    id: "customers",
    target: 1000,
    useGrouping: true,
    suffix: "+",
    caption: "Happy Customers",
  },
  {
    id: "experience",
    target: 10,
    suffix: "+",
    caption: "Years of Experience",
  },
];
