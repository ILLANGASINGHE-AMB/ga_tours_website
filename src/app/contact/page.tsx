import type { Metadata } from "next";
import { Phone, Mail, MapPin, Clock, MessageCircle, ExternalLink } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { ContactForm } from "@/components/ContactForm";
import { getPublicData } from "@/lib/store";
import { buildWhatsAppUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const data = getPublicData();
  const seo = data.seo.find((s) => s.path === "/contact" || s.path === "/contact-us");
  return {
    title: seo?.title || "Contact Us | GA Tours",
    description: seo?.description,
  };
}

export default function ContactPage() {
  const { settings } = getPublicData();
  const waUrl = buildWhatsAppUrl(
    settings.whatsappDefault,
    `Hello ${settings.companyName}, I would like to speak with your team.`
  );

  return (
    <PublicShell theme="contact">
      <section className="ga-sl-hero py-16 text-ink">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ga-hero-enter">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Get in Touch
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal sm:text-5xl text-ink">
            Contact Us
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink-muted">
            Available daily for vehicle rentals, airport transfers, private tours, and custom wedding quotations across Sri Lanka.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-start gap-4 rounded-2xl border border-border-soft bg-white p-5">
              <Phone className="mt-0.5 h-5 w-5 text-forest" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Telephone</p>
                <a href={`tel:${settings.phone}`} className="mt-0.5 block text-base font-semibold text-ink hover:text-forest">
                  {settings.phone}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-border-soft bg-white p-5">
              <Mail className="mt-0.5 h-5 w-5 text-forest" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Email</p>
                <a href={`mailto:${settings.email}`} className="mt-0.5 block text-base font-semibold text-ink hover:text-forest">
                  {settings.email}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-border-soft bg-white p-5">
              <MapPin className="mt-0.5 h-5 w-5 text-forest" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Address</p>
                <p className="mt-0.5 text-sm font-semibold text-ink">{settings.address}</p>
                {settings.mapDirectionsUrl && (
                  <a
                    href={settings.mapDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                  >
                    Open in Google Maps
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-border-soft bg-white p-5">
              <Clock className="mt-0.5 h-5 w-5 text-forest" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Business Hours</p>
                <p className="mt-0.5 text-sm font-semibold text-ink">{settings.businessHours}</p>
              </div>
            </div>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-whatsapp py-3.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
            >
              <MessageCircle className="h-5 w-5" />
              Message Us on WhatsApp
            </a>
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>

        {/* Map Embed */}
        {settings.mapEmbedUrl && (
          <div className="mt-12 overflow-hidden rounded-3xl border border-border-soft bg-white shadow-sm">
            <iframe
              title="GA Tours Location Map"
              src={settings.mapEmbedUrl}
              className="h-[340px] w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        )}
      </section>
    </PublicShell>
  );
}
