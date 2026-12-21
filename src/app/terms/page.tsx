import { PublicShell } from "@/components/PublicShell";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function TermsPage() {
  const { settings } = getPublicData();
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-dark">
          Booking & Rental Conditions
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink">
          Terms & Conditions
        </h1>
        <div className="mt-8 space-y-5 rounded-3xl border border-border-soft bg-white p-8 text-sm leading-relaxed text-ink-muted whitespace-pre-line">
          {settings.termsAndConditions}
        </div>
      </section>
    </PublicShell>
  );
}
