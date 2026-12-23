export type ServiceSlug = "rent-a-car" | "tourism" | "wedding-and-events";

export type BookingStatus =
  | "New"
  | "Contacted"
  | "Quotation Sent"
  | "Confirmed"
  | "Completed"
  | "Cancelled";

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
}

export interface Vehicle {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  service: ServiceSlug;
  categoryLabel: string;
  tagline: string;
  description: string;
  startingPrice?: string;
  priceUnit?: string;
  availabilityNote: string;
  featured: boolean;
  active: boolean;
  archived: boolean;
  image: string;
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

export interface ServiceContent {
  slug: ServiceSlug;
  title: string;
  shortTitle: string;
  badge: string;
  summary: string;
  description: string;
  image: string;
  highlights: string[];
  useCases: string[];
  requirements?: string[];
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

export interface BookingDocument {
  id: string;
  label: "NIC Front" | "NIC Back" | "Passport / Other";
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface BookingNote {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  reference: string;
  service: ServiceSlug;
  vehicleId?: string;
  vehicleName: string;
  status: BookingStatus;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress?: string;
  nicOrPassport?: string;
  // Rent a car fields
  pickupDate?: string;
  pickupTime?: string;
  returnDate?: string;
  returnTime?: string;
  pickupLocation?: string;
  returnLocation?: string;
  // Tourism fields
  passengerCount?: string;
  destination?: string;
  tripType?: string;
  // Wedding & Events fields
  eventType?: string;
  eventLocation?: string;
  duration?: string;
  // Common
  notes?: string;
  documentConsent?: boolean;
  documents: BookingDocument[];
  internalNotes: BookingNote[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: "Unread" | "Read" | "Replied";
  createdAt: string;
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
}

export interface Database {
  users: AdminUser[];
  settings: SiteSettings;
  hero: HeroContent;
  homepageSections: HomepageSectionConfig[];
  services: ServiceContent[];
  whyChooseUs: WhyChooseUsItem[];
  navigation: NavigationItem[];
  vehicles: Vehicle[];
  faqs: FAQItem[];
  testimonials: Testimonial[];
  gallery: GalleryItem[];
  seo: SeoEntry[];
  bookings: Booking[];
  contactMessages: ContactMessage[];
  activityLogs: ActivityLog[];
}
