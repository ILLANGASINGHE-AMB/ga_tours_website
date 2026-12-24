import { getPublicData } from "@/lib/store";
import { getSiteContent } from "@/lib/content";
import { getAdminSecretPath } from "@/lib/adminPath";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import "@/styles/sri-lankan-themes.css";

export type PageTheme =
  | "about"
  | "contact"
  | "destinations"
  | "gallery"
  | "tourism"
  | "rent-a-car"
  | "wedding-and-events"
  | "our-fleet"
  | "book"
  | "feedback"
  | "legal";

export async function PublicShell({
  children,
  theme = "about",
}: {
  children: React.ReactNode;
  theme?: PageTheme;
}) {
  const [data, content] = await Promise.all([getPublicData(), getSiteContent()]);
  return (
    <div className="flex min-h-screen flex-col" data-sl-theme={theme}>
      <Header nav={content.nav} inquireLabel={content.hero.inquireLabel} services={content.services.map((s) => ({ label: s.shortTitle || s.title, href: s.href }))} />
      <main className="ga-inner-page flex-1 pt-[90px]" data-sl-theme={theme}>
        {children}
      </main>
      <Footer
        settings={data.settings}
        navItems={data.navigation}
        services={content.services}
        adminHref={getAdminSecretPath()}
      />
      <FloatingWhatsApp
        phone={data.settings.whatsappDefault}
        companyName={data.settings.companyName}
        callPhone={data.settings.phone}
        email={data.settings.email}
        facebookUrl={data.settings.facebookUrl}
      />
    </div>
  );
}
