import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/about" || s.path === "/about-us");
  return {
    title: seo?.title || "About Us | GA Tours",
    description: seo?.description,
  };
}

export default function AboutPage() {
  const { settings } = getPublicData();

  return (
    <PublicShell>
      <section className="bg-gradient-to-b from-[#f7d9c6] via-[#fbe7da] to-[#fdf0e7] py-16 text-ink lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Our Story
          </p>
          <h1 className="mt-3 max-w-3xl font-serif text-4xl font-normal leading-tight sm:text-5xl text-ink">
            {settings.aboutHeadline}
          </h1>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5 text-base leading-relaxed text-ink-muted">
            {settings.aboutStory.split("\n\n").map((para, i) => (
              <p key={i}>{para}</p>
            ))}

            <div className="mt-8 rounded-2xl border border-border-soft bg-white p-6">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 text-forest shrink-0" />
                <div>
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    Service Coverage
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{settings.serviceArea}</p>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <Link
                href="/our-fleet"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-forest"
              >
                Explore Our Fleet
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="ga-photo-stack">
              <img
                src="/images/hero-sri-lanka.jpg"
                alt="GA Tours white vehicle fleet"
                className="ga-stack-back"
              />
              <img
                src="/images/tourism-highlands.jpg"
                alt="Scenic Sri Lanka tourism landscape"
                className="ga-stack-front"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              {settings.aboutStats.map((st) => (
                <div
                  key={st.label}
                  className="rounded-2xl border border-border-soft bg-white p-5 text-center"
                >
                  <p className="font-serif text-2xl font-semibold text-ink">
                    {st.value}
                  </p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wider text-ink-muted">
                    {st.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
