import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { buildBreadcrumbJsonLd, buildSocialMetadata, serializeJsonLd } from "@/lib/seo";
import { getPublicData } from "@/lib/store";

export const revalidate = 60;

const TERMS_TITLE = "Terms & Conditions | GA Tours and Rent a Car Sri Lanka";
const TERMS_DESCRIPTION =
  "Review the booking, vehicle rental, tourism transfer, and wedding car hire terms and conditions for GA Tours and Rent a Car in Sri Lanka.";

export const metadata: Metadata = {
  title: TERMS_TITLE,
  description: TERMS_DESCRIPTION,
  alternates: { canonical: "/terms" },
  ...buildSocialMetadata({
    title: TERMS_TITLE,
    description: TERMS_DESCRIPTION,
    url: "/terms",
  }),
};

export default async function TermsPage() {
  const { settings } = await getPublicData();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Terms & Conditions", path: "/terms" },
  ]);
  return (
    <PublicShell theme="legal">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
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
