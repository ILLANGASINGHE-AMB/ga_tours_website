import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { getPublicData } from "@/lib/store";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Privacy Policy | GA Tours and Rent a Car Sri Lanka",
  description:
    "Read the GA Tours and Rent a Car privacy policy covering customer inquiry details, rental verification documents, and data protection in Sri Lanka.",
  alternates: { canonical: "/privacy-policy" },
  openGraph: {
    title: "Privacy Policy | GA Tours and Rent a Car Sri Lanka",
    description:
      "Read the GA Tours and Rent a Car privacy policy covering customer inquiry details, rental verification documents, and data protection in Sri Lanka.",
    url: "/privacy-policy",
    type: "website",
  },
};

export default async function PrivacyPolicyPage() {
  const { settings } = await getPublicData();
  return (
    <PublicShell theme="legal">
      <section className="ga-sl-hero py-14 text-ink">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Legal & Data Protection
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink">
            Privacy Policy
          </h1>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="space-y-5 rounded-3xl border border-border-soft bg-white p-8 text-sm leading-relaxed text-ink-muted whitespace-pre-line shadow-sm">
          {settings.privacyPolicy}
        </div>
      </section>
    </PublicShell>
  );
}
