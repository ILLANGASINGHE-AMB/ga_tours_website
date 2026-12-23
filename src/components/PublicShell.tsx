import { getPublicData } from "@/lib/store";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";

export function PublicShell({ children }: { children: React.ReactNode }) {
  const data = getPublicData();
  return (
    <div className="flex min-h-screen flex-col">
      <Header navItems={data.navigation} />
      <main className="ga-inner-page flex-1 pt-[74px]">{children}</main>
      <Footer
        settings={data.settings}
        navItems={data.navigation}
        services={data.services}
      />
      <FloatingWhatsApp
        phone={data.settings.whatsappDefault}
        companyName={data.settings.companyName}
      />
    </div>
  );
}
