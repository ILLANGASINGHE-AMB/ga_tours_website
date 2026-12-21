import Link from "next/link";
import { Mail, MapPin, Phone, Clock, MessageCircle } from "lucide-react";
import type { NavigationItem, ServiceContent, SiteSettings } from "@/types/cms";
import { buildWhatsAppUrl } from "@/lib/utils";

export function Footer({
  settings,
  navItems,
  services,
}: {
  settings: SiteSettings;
  navItems: NavigationItem[];
  services: ServiceContent[];
}) {
  const footerLinks = navItems.filter((n) => n.location === "footer" && n.visible);
  const waUrl = buildWhatsAppUrl(
    settings.whatsappDefault,
    `Hello ${settings.companyName}, I would like to inquire about your transport services.`
  );

  return (
    <footer className="mt-auto bg-ink text-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link href="/" className="inline-block rounded-2xl bg-white px-4 py-2.5 shadow-sm">
              <img
                src="/images/ga-tours-logo.png"
                alt={`${settings.companyName} logo`}
                className="h-11 w-auto object-contain"
              />
            </Link>
            <p className="mt-5 text-sm leading-relaxed text-white/70">
              Dependable self-drive vehicle rentals, private Sri Lanka tourism transport, and luxury wedding & event hires.
            </p>
            <div className="mt-6 flex items-center gap-3">
              {settings.facebookUrl && (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-accent hover:text-accent"
                >
                  Facebook
                </a>
              )}
              {settings.instagramUrl && (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-accent hover:text-accent"
                >
                  Instagram
                </a>
              )}
              {settings.tiktokUrl && (
                <a
                  href={settings.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-accent hover:text-accent"
                >
                  TikTok
                </a>
              )}
            </div>
          </div>

          {/* Services */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
              Services
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-white/75">
              {services.map((service) => (
                <li key={service.slug}>
                  <Link href={service.href} className="transition hover:text-white">
                    {service.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/our-fleet" className="transition hover:text-white">
                  Complete Fleet Overview
                </Link>
              </li>
            </ul>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
              Quick Links
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-white/75">
              {footerLinks.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="transition hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
              Contact Us
            </h3>
            <ul className="mt-5 space-y-3.5 text-sm text-white/75">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <a href={`tel:${settings.phone}`} className="hover:text-white">
                  {settings.phone}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <a href={`mailto:${settings.email}`} className="hover:text-white">
                  {settings.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{settings.address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{settings.businessHours}</span>
              </li>
            </ul>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-whatsapp px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Quick Inquiry
            </a>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-white/50 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.companyName}. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link href="/privacy-policy" className="hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/admin" className="hover:text-white">
              CMS Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
