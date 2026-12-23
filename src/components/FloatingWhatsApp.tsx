import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/utils";

export function FloatingWhatsApp({
  phone,
  companyName,
}: {
  phone: string;
  companyName: string;
}) {
  const href = buildWhatsAppUrl(
    phone,
    `Hello ${companyName}, I would like to inquire about vehicle availability and pricing.`
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] right-[max(14px,env(safe-area-inset-right))] sm:bottom-5 sm:right-5 z-40 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2.5 rounded-full bg-whatsapp p-2.5 sm:px-4 sm:py-3 text-sm font-semibold text-white shadow-md sm:shadow-lg shadow-whatsapp/25 transition duration-200 hover:scale-105 hover:brightness-105"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
