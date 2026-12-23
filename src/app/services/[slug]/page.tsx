import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, MapPin } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { InquiryCta } from "@/components/InquiryCta";
import { getSiteContent } from "@/lib/content";
import { getPublicData } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === slug);
  if (!service) return { title: "Service not found | GA Tours" };
  return { title: `${service.title} | GA Tours`, description: service.summary };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const { services } = await getSiteContent();
  const service = services.find((s) => s.slug === slug);
  if (!service) notFound();
  // Services with their own dedicated page keep it.
  if (!service.href.startsWith("/services/")) redirect(service.href);
  const { settings } = await getPublicData();

  return (
    <PublicShell theme="tourism">
      <section className="ga-sl-hero text-ink">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div className="ga-hero-enter">
            {service.badge && (
              <span className="inline-block rounded-full border border-accent/30 bg-white/75 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                {service.badge}
              </span>
            )}
            <h1 className="mt-4 font-serif text-4xl font-normal text-ink sm:text-5xl">{service.title}</h1>
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink-muted">{service.description || service.summary}</p>
            <ul className="mt-6 space-y-2.5 text-sm text-ink/90">
              {service.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                  {h}
                </li>
              ))}
            </ul>
          </div>
          <div className="overflow-hidden rounded-3xl shadow-2xl ga-hero-enter-delay">
            {service.image ? (
              <img src={service.image} alt={service.title} className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-alt text-sm text-ink-muted">
                No image uploaded yet
              </div>
            )}
          </div>
        </div>
      </section>

      {service.useCases.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="rounded-3xl border border-border-soft bg-white p-7">
            <h3 className="font-serif text-2xl font-semibold text-ink">What we offer</h3>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {service.useCases.map((uc) => (
                <div key={uc} className="flex items-center gap-2.5 rounded-xl bg-surface px-4 py-3 text-sm font-medium text-ink">
                  <MapPin className="h-4 w-4 shrink-0 text-forest" />
                  {uc}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <InquiryCta
            whatsapp={service.whatsappNumber || settings.whatsappDefault}
            subject={service.shortTitle || service.title}
          />
        </div>
      </section>
    </PublicShell>
  );
}
