"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, Minus, Plus } from "lucide-react";
import type { DestinationEntry } from "@/types/cms";
import {
  buildDestinationQuestionWhatsAppUrl,
  buildDestinationWhatsAppUrl,
} from "@/lib/destinationWhatsApp";

function toDateInputValue(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function DestinationTripPlanner({
  destination,
  whatsappNumber,
}: {
  destination: DestinationEntry;
  whatsappNumber: string;
}) {
  const [today, setToday] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setDate(end.getDate() + 5);
    setToday(toDateInputValue(now));
    setTravelDate(toDateInputValue(start));
    setReturnDate(toDateInputValue(end));
  }, []);

  useEffect(() => {
    setSent(false);
  }, [destination.slug]);

  const tripWhatsAppUrl = buildDestinationWhatsAppUrl(whatsappNumber, destination, {
    travelDate,
    returnDate,
    passengers,
  });

  const questionWhatsAppUrl = buildDestinationQuestionWhatsAppUrl(
    whatsappNumber,
    destination,
  );

  return (
    <div className="rounded-3xl border border-border-soft bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-xl font-bold text-ink">Plan Your Trip</h3>
        <span className="rounded-full bg-whatsapp/10 px-3 py-1 text-[11px] font-semibold text-whatsapp">
          WhatsApp Direct
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 divide-x divide-border-soft rounded-2xl bg-surface/70 p-3">
        <label className="block pr-3">
          <span className="block text-[11px] font-medium text-ink-muted">
            Travel Date
          </span>
          <input
            type="date"
            value={travelDate}
            min={today || undefined}
            onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
            onChange={(e) => {
              const next = e.target.value;
              setTravelDate(next);
              if (returnDate && next && returnDate < next) {
                setReturnDate(next);
              }
              setSent(false);
            }}
            className="mt-1 w-full bg-transparent text-base sm:text-sm font-bold text-ink focus:outline-none"
          />
        </label>
        <label className="block pl-3">
          <span className="block text-[11px] font-medium text-ink-muted">
            Return Date
          </span>
          <input
            type="date"
            value={returnDate}
            min={travelDate || today || undefined}
            onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
            onChange={(e) => {
              setReturnDate(e.target.value);
              setSent(false);
            }}
            className="mt-1 w-full bg-transparent text-base sm:text-sm font-bold text-ink focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">Passengers</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Remove passengers"
            disabled={passengers <= 1}
            onClick={() => {
              setPassengers((p) => Math.max(1, p - 1));
              setSent(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-white text-ink transition hover:bg-surface-alt disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <output aria-label="passengers" className="min-w-[24px] text-center text-sm font-bold text-ink">
            {passengers}
          </output>
          <button
            type="button"
            aria-label="Add passengers"
            disabled={passengers >= 20}
            onClick={() => {
              setPassengers((p) => Math.min(20, p + 1));
              setSent(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border-soft bg-white text-ink transition hover:bg-surface-alt disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <a
          href={tripWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setSent(true)}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-whatsapp px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-105 active:scale-[0.98]"
        >
          {sent ? (
            <>
              <Check className="h-4 w-4" />
              Opened in WhatsApp — Send Again
            </>
          ) : (
            <>
              <MessageCircle className="h-4 w-4" />
              Request Trip on WhatsApp
            </>
          )}
        </a>
        <a
          href={questionWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:border-ink/40 hover:bg-surface/40"
        >
          Ask a Question
        </a>
      </div>
    </div>
  );
}
