import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/utils";

/** Replaces the old booking wizard: sends visitors to WhatsApp or the contact page. */
export function InquiryCta({
  whatsapp,
  subject,
  heading = "Ready to book? Talk to our team",
}: {
  whatsapp: string;
  /** What the inquiry is about, e.g. a vehicle name or service. */
  subject: string;
  heading?: string;
}) {
  const href = buildWhatsAppUrl(whatsapp, `Hello GA Tours, I would like to inquire about ${subject}.`);
  return (
    <div id="inquire" className="rounded-3xl border border-border-soft bg-white p-8 text-center shadow-sm">
      <h2 className="font-serif text-2xl font-semibold text-ink">{heading}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm text-ink-muted">
        Message us on WhatsApp or send an inquiry and we will confirm availability and pricing for {subject}.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-whatsapp px-7 py-3.5 text-sm font-semibold text-white transition hover:opacity-90">
          <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
        </a>
        <Link href="/contact" className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-forest">
          <Phone className="h-4 w-4" /> Contact Us
        </Link>
      </div>
    </div>
  );
}
