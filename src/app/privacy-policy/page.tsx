import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { buildBreadcrumbJsonLd, buildSocialMetadata, serializeJsonLd } from "@/lib/seo";
import { getPublicData } from "@/lib/store";

export const revalidate = 60;

const PRIVACY_TITLE = "Privacy Policy | GA Tours and Rent a Car Sri Lanka";
const PRIVACY_DESCRIPTION =
  "Read the GA Tours and Rent a Car privacy policy covering customer inquiry details, rental verification documents, and data protection in Sri Lanka.";

export const metadata: Metadata = {
  title: PRIVACY_TITLE,
  description: PRIVACY_DESCRIPTION,
  alternates: { canonical: "/privacy-policy" },
  ...buildSocialMetadata({
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    url: "/privacy-policy",
  }),
};

export default async function PrivacyPolicyPage() {
  const { settings } = await getPublicData();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Privacy Policy", path: "/privacy-policy" },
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
