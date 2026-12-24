import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { getPublicData } from "@/lib/store";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Terms & Conditions | GA Tours and Rent a Car Sri Lanka",
  description:
    "Review the booking, vehicle rental, tourism transfer, and wedding car hire terms and conditions for GA Tours and Rent a Car in Sri Lanka.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms & Conditions | GA Tours and Rent a Car Sri Lanka",
    description:
      "Review the booking, vehicle rental, tourism transfer, and wedding car hire terms and conditions for GA Tours and Rent a Car in Sri Lanka.",
    url: "/terms",
    type: "website",
  },
};

export default async function TermsPage() {
  const { settings } = await getPublicData();
  return (
    <PublicShell theme="legal">
      <section className="ga-sl-hero py-14 text-ink">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Booking & Rental Conditions
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink">
            Terms & Conditions
          </h1>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="space-y-5 rounded-3xl border border-border-soft bg-white p-8 text-sm leading-relaxed text-ink-muted whitespace-pre-line shadow-sm">
          {settings.termsAndConditions}
        </div>
      </section>
    </PublicShell>
  );
}
