export type CoreServiceSlug = "rent-a-car" | "tourism" | "wedding-and-events";
export type ServiceSlug = string;

export type GalleryCategory =
  | "Vehicles"
  | "Tourism"
  | "Weddings"
  | "Events"
  | "Company";

export interface VehicleSpec {
  capacity: string;
  transmission: "Automatic" | "Manual" | "CVT Hybrid";
  fuelType: "Petrol" | "Diesel" | "Hybrid";
  luggage: string;
  ac: string;
  driverOption: string;
  year: string;
  color: string;
  /** Colour dot (#rrggbb) shown next to the colour name; empty = guessed from the colour name. */
  swatch?: string;
}

export interface Vehicle {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  service: ServiceSlug;
  categoryLabel: string;
  manufacturer?: string;
  backdropWord?: string;
  /** Title shown in the /tourism hero for this vehicle (falls back to the vehicle name). */
  heroHeadline?: string;
  tagline: string;
  description: string;
  /** Local (Sri Lankan resident) rate or quote label. */
  startingPrice?: string;
  /** Foreign (tourist / visitor) rate or quote label. */
  startingPriceForeign?: string;
  priceUnit?: string;
  availabilityNote: string;
  featured: boolean;
  active: boolean;
  archived: boolean;
  image: string;
  cutoutImage?: string;
  galleryImages: string[];
  features: string[];
  specs: VehicleSpec;
  order: number;
}

export interface HomepageSectionConfig {
  id:
    | "hero"
    | "services"
    | "featured-vehicles"
    | "why-choose-us"
    | "about-preview"
    | "testimonials"
    | "gallery-preview"
    | "contact";
  label: string;
  visible: boolean;
  order: number;
}

export interface HeroContent {
  eyebrow: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaLink: string;
  secondaryCtaLabel: string;
  secondaryCtaLink: string;
  image: string;
  alignment: "left" | "center";
}

export interface ServiceInfoSection {
  id: string;
  title: string;
  description: string;
  image?: string;
  points?: string[];
}

export interface ServiceContent {
  slug: string;
  title: string;
  shortTitle: string;
  badge: string;
  summary: string;
  description: string;
  image: string;
  highlights: string[];
  useCases: string[];
  requirements?: string[];
  sections?: ServiceInfoSection[];
  whatsappNumber: string;
  ctaLabel: string;
  href: string;
}

export interface WhyChooseUsItem {
  id: string;
  title: string;
  description: string;
  icon: "shield" | "clock" | "sparkles" | "car" | "award" | "compass";
  order: number;
}

export interface NavigationItem {
  id: string;
  label: string;
  href: string;
  location: "header" | "footer";
  visible: boolean;
  order: number;
}

export interface FAQItem {
  id: string;
  service: ServiceSlug | "general";
  question: string;
  answer: string;
  order: number;
  visible: boolean;
}

export interface Testimonial {
  id: string;
  customerName: string;
  email?: string;
  location: string;
  service: ServiceSlug;
  rating: number;
  message: string;
  status: "Pending" | "Approved" | "Rejected";
  published: boolean;
  consentGiven: boolean;
  createdAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  image: string;
  alt: string;
  featured: boolean;
  visible: boolean;
  order: number;
}

export interface SeoEntry {
  path: string;
  title: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  indexable: boolean;
}

export interface SiteSettings {
  companyName: string;
  tagline: string;
  logoText: string;
  logoSubtext: string;
  phone: string;
  email: string;
  address: string;
  serviceArea: string;
  businessHours: string;
  mapEmbedUrl: string;
  mapDirectionsUrl: string;
  whatsappDefault: string;
  whatsappRentACar: string;
  whatsappTourism: string;
  whatsappEvents: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  searchConsoleVerification: string;
  robotsDisallowPaths: string[];
  aboutHeadline: string;
  aboutStory: string;
  aboutStats: { label: string; value: string }[];
  privacyPolicy: string;
  termsAndConditions: string;
}

export interface ActivityLog {
  id: string;
  actor: string;
  action: string;
  entity: string;
  detail: string;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: "Super Admin" | "Manager";
  passwordHash: string;
  /** Two-factor sign-in (TOTP). The secret is AES-GCM encrypted; see src/lib/totp.ts. */
  totpSecretEnc?: string;
  totpEnabled?: boolean;
  /** Last accepted 30-second time step, so a code cannot be used twice. */
  totpLastStep?: number;
  /** SHA-256 hashes of unused one-time recovery codes. */
  recoveryHashes?: string[];
}

export interface TourismCard {
  id: string;
  title: string;
  tripType: string;
  description: string;
  image: string;
  order: number;
}

export interface CustomerRecord {
  id: string;
  reference: string;
  service: ServiceSlug;
  vehicleId: string;
  vehicleName: string;
  customerName: string;
  nicNumber: string;
  phone: string;
  address: string;
  email: string;
  pickupDate: string;
  returnDate: string;
  pickupTime: string;
  pickupLocation: string;
  specialNotes: string;
  estimatedTotal: string;
  /** Whether the customer booked under Local or Foreign pricing. */
  customerType?: "local" | "foreign";
  nicFrontPath: string;
  nicBackPath: string;
  nicExpiresAt: string;
  createdAt: string;
}

export interface RentalDocSettings {
  /** Expiration duration for NIC photos / WhatsApp signed links, in hours (1–8760). */
  nicExpiryHours: number;
  /** When true, expired NIC files are deleted from storage; when false, admin can still download after link expiry. */
  autoDeleteExpired: boolean;
}

export interface Database {
  users: AdminUser[];
  settings: SiteSettings;
  hero: HeroContent;
  homepageSections: HomepageSectionConfig[];
  services: ServiceContent[];
  tourismCards?: TourismCard[];
  tourismPage?: import("@/lib/tourismPage").TourismPageContent;
  rentCarPage?: import("@/lib/rentCarPage").RentCarPageContent;
  eventsPage?: import("@/lib/eventsPage").EventsPageContent;
  whyChooseUs: WhyChooseUsItem[];
  navigation: NavigationItem[];
  vehicles: Vehicle[];
  faqs: FAQItem[];
  testimonials: Testimonial[];
  gallery: GalleryItem[];
  seo: SeoEntry[];
  activityLogs: ActivityLog[];
  customerRecords?: CustomerRecord[];
  rentalDocSettings?: RentalDocSettings;
  siteConfig: SiteConfigState;
  siteContent: SiteContentState;
  /** Edit counter per admin section ("vehicles", "siteContent", ...). Detects two people editing the same thing. */
  revisions?: Record<string, number>;
}

/* ---------- Site appearance config (draft / publish) ---------- */

export interface ThemeColors {
  ink: string;
  inkMuted: string;
  surface: string;
  surfaceCard: string;
  surfaceAlt: string;
  borderSoft: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  forest: string;
  forestLight: string;
  whatsapp: string;
}

export interface SplashSlide {
  src: string;
  name: string;
  region: string;
}

export interface SplashConfig {
  enabled: boolean;
  durationMs: number;
  eyebrow: string;
  wordmark: string;
  footerPrefix: string;
  logo: string;
  slides: SplashSlide[];
}

export interface BrandingConfig {
  logo: string;
  favicon: string;
}

export interface SiteConfig {
  theme: ThemeColors;
  splash: SplashConfig;
  branding: BrandingConfig;
}

export interface SiteConfigState {
  published: SiteConfig;
  draft: SiteConfig | null;
  previous: SiteConfig | null;
  publishedAt: string;
}

/* ---------- Editable page content (draft / publish) ---------- */

export interface DestinationEntry {
  slug: string;
  name: string;
  area: string;
  description: string;
  highlights: string[];
  nearby: string[];
  image: string;
  heroImage?: string;
  galleryImages?: string[];
}

export interface MomentPhoto {
  id: string;
  title: string;
  caption: string;
  image: string;
  alt: string;
  category: GalleryCategory;
}

export interface MomentCollection {
  slug: string;
  title: string;
  subtitle: string;
  coverImage: string;
  coverAlt: string;
  categories: GalleryCategory[];
  curatedPhotos: MomentPhoto[];
}

export interface HomeContent {
  exploreHeading: string;
  exploreViewAllLabel: string;
  momentsHeading: string;
  momentsSubheading: string;
  aboutEyebrow: string;
  aboutLine1: string;
  aboutLine2: string;
  aboutStatement: string;
  aboutSupporting: string;
  aboutLinkLabel: string;
  aboutImage: string;
  aboutImageAlt: string;
}

export interface AboutPhoto {
  url: string;
  alt: string;
}

export interface AboutPageContent {
  eyebrow: string;
  headline: string;
  story: string;
  stats: { label: string; value: string }[];
  coverageTitle: string;
  ctaLabel: string;
  photoBack: string;
  photoBackAlt: string;
  photoFront: string;
  photoFrontAlt: string;
  photos?: AboutPhoto[];
}

export interface SiteContent {
  home: HomeContent;
  services: ServiceContent[];
  destinations: DestinationEntry[];
  moments: MomentCollection[];
  aboutPage: AboutPageContent;
  freight: FreightContent;
  marquee: string[];
  why: WhyContent;
  hero: HomeHeroContent;
  nav: NavContent;
  /** Admin picture choices for fixed spots (logos, cutouts, page illustrations…), keyed as in lib/siteImages.ts. */
  images?: Record<string, string>;
}

export interface SiteContentState {
  published: SiteContent;
  draft: SiteContent | null;
  previous: SiteContent | null;
  publishedAt: string;
}

export interface FreightFeature {
  titleLines: string[];
  descLines: string[];
}

export interface FreightServiceRow {
  title: string;
  subtitle: string;
  description: string;
  cta: string;
  href: string;
}

/** All the text in the scroll-story section on the home page (the train video itself is fixed). */
export interface HeroSlideContent {
  /** Big title, one entry per line */
  lines: string[];
  /** Title shown on phones */
  mobileTitle: string;
  subtitle: string;
  description: string;
  image: string;
  /** Portrait photo shown on phones */
  mobileImage: string;
  /** Vertical focus of the photo, e.g. "60%" */
  position: string;
}

export interface HeroStatContent {
  target: number;
  decimals: number;
  useGrouping: boolean;
  suffix: string;
  caption: string;
}

export interface NavLinkContent {
  label: string;
  href: string;
}

export interface NavContent {
  /** Links across the top bar. A link marked dropdown opens the Services list instead of going to a page. */
  main: (NavLinkContent & { dropdown: boolean })[];
  /** Links in the round menu button on the right. */
  menu: NavLinkContent[];
}

export interface HomeHeroContent {
  slides: HeroSlideContent[];
  stats: HeroStatContent[];
  inquireLabel: string;
}

export interface FreightContent {
  eyebrow: string;
  headlineLines: string[];
  features: FreightFeature[];
  servicesHeading: string;
  servicesHeadingDim: string;
  servicesParagraph: string;
  serviceRows: FreightServiceRow[];
}

export interface WhyContent {
  headingAccent: string;
  heading: string;
  items: { title: string; description: string }[];
}
