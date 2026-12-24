import type { Metadata } from "next";
import { Star } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { FeedbackForm } from "@/components/FeedbackForm";
import { buildBreadcrumbJsonLd, serializeJsonLd } from "@/lib/seo";
import { getPublicData, readDbCached } from "@/lib/store";
import { formatServiceName } from "@/lib/utils";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const db = await readDbCached();
  const seo = db.seo.find((s) => s.path === "/feedback");
  const title = seo?.title || "Customer Feedback & Reviews | GA Tours";
  const description =
    seo?.description ||
    "Read verified customer testimonials or share your own experience with GA Tours vehicle rental, tourism, and event hire in Sri Lanka.";
  return {
    title,
    description,
    alternates: { canonical: "/feedback" },
    openGraph: { title, description, url: "/feedback", type: "website", images: ["/images/og-preview.jpg"] },
    twitter: { card: "summary_large_image", title, description, images: ["/images/og-preview.jpg"] },
  };
}

export default async function FeedbackPage() {
  const { testimonials } = await getPublicData();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Customer Feedback", path: "/feedback" },
  ]);

  return (
    <PublicShell theme="feedback">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <section className="ga-sl-hero py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <h1 className="font-serif text-4xl font-normal sm:text-5xl text-ink">
            Customer Feedback
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            Read verified reviews from our rental, tourism, and wedding clients—or share your own experience with our team.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Approved Reviews ({testimonials.length})
            </h2>
            {testimonials.length === 0 ? (
              <p className="text-sm text-ink-muted">No published reviews yet.</p>
            ) : (
              testimonials.map((t) => (
                <article
                  key={t.id}
                  className="rounded-3xl border border-border-soft bg-white p-7 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: t.rating }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-accent text-accent" />
                      ))}
                    </div>
                    <span className="rounded-full bg-surface-alt px-3 py-1 text-[11px] font-semibold text-ink-muted">
                      {formatServiceName(t.service)}
                    </span>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                    “{t.message}”
                  </p>
                  <div className="mt-5 border-t border-border-soft pt-4">
                    <p className="text-sm font-bold text-ink">{t.customerName}</p>
                    <p className="text-xs text-ink-muted">{t.location}</p>
                  </div>
                </article>
              ))
            )}
          </div>

          <div className="lg:col-span-5">
            <FeedbackForm />
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
