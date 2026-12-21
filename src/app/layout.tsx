import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { readDb } from "@/lib/store";
import { LoadingSplash } from "@/components/LoadingSplash";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const db = readDb();
  const homeSeo = db.seo.find((s) => s.path === "/");
  return {
    title: homeSeo?.title || `${db.settings.companyName} | ${db.settings.tagline}`,
    description:
      homeSeo?.description ||
      "Vehicle rentals, tourism transport, and luxury wedding & event hires across Sri Lanka.",
    verification: db.settings.searchConsoleVerification
      ? { google: db.settings.searchConsoleVerification }
      : undefined,
    openGraph: {
      title: homeSeo?.title || db.settings.companyName,
      description: homeSeo?.description || db.settings.tagline,
      images: homeSeo?.ogImage ? [homeSeo.ogImage] : ["/images/hero-sri-lanka.jpg"],
      type: "website",
    },
    icons: {
      icon: "/images/ga-tours-logo.png",
      apple: "/images/ga-tours-logo.png",
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const db = readDb();
  return (
    <html lang="en" className={poppins.variable}>
      <body className="min-h-screen flex flex-col bg-surface font-sans text-ink antialiased">
        <LoadingSplash companyName={db.settings.companyName} tagline={db.settings.tagline} />
        {children}
      </body>
    </html>
  );
}
