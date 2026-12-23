"use client";

import { useState, useMemo } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Upload,
  X,
  FileText,
  MessageCircle,
  Download,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Info,
} from "lucide-react";
import type { Booking, ServiceSlug, Vehicle } from "@/types/cms";
import { buildBookingWhatsAppMessage, buildWhatsAppUrl, cn, formatFileSize } from "@/lib/utils";

interface BookingWizardProps {
  service: ServiceSlug;
  vehicles: Vehicle[];
  defaultVehicleId?: string;
  whatsappFallback: string;
}

interface SubmittedResult {
  booking: Booking;
  whatsappNumber: string;
  pdfUrl: string;
}

const RENT_STEPS = [
  "Vehicle",
  "Customer",
  "Rental",
  "Documents",
  "Review",
];

function FilePreviewBox({
  label,
  file,
  onSelect,
  onRemove,
  hint,
}: {
  label: string;
  file: File | null;
  onSelect: (f: File) => void;
  onRemove: () => void;
  hint: string;
}) {
  const previewUrl = useMemo(() => {
    if (!file || !file.type.startsWith("image/")) return null;
    return URL.createObjectURL(file);
  }, [file]);

  return (
    <div className="rounded-2xl border border-dashed border-border-soft bg-surface p-4 transition hover:border-forest/50">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-bold uppercase tracking-wider text-ink">
          {label}
        </span>
        {file && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
          >
            <X className="h-3 w-3" />
            Remove
          </button>
        )}
      </div>

      {!file ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl bg-white px-4 py-7 text-center border border-border-soft/60 hover:bg-surface-alt/40 transition">
          <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent-dark">
            <Upload className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-ink">Tap to upload file</p>
          <p className="mt-1 text-[11px] text-ink-muted">{hint}</p>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) onSelect(selected);
            }}
          />
        </label>
      ) : (
        <div className="flex items-center gap-3 rounded-xl bg-white p-3 border border-border-soft">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={label}
              className="h-16 w-20 rounded-lg object-cover border border-border-soft shrink-0"
            />
          ) : (
            <div className="flex h-16 w-20 items-center justify-center rounded-lg bg-surface-alt text-forest shrink-0">
              <FileText className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ink">{file.name}</p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {formatFileSize(file.size)} · Ready for private upload
            </p>
            <label className="mt-1.5 inline-block cursor-pointer text-[11px] font-semibold text-forest hover:underline">
              Replace file
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) onSelect(selected);
                }}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export function BookingWizard({
  service,
  vehicles,
  defaultVehicleId,
  whatsappFallback,
}: BookingWizardProps) {
  const serviceVehicles = vehicles.filter((v) => v.service === service);
  const initialVehicle =
    serviceVehicles.find((v) => v.id === defaultVehicleId) || serviceVehicles[0];

  const [step, setStep] = useState(0);
  const [vehicleId, setVehicleId] = useState(initialVehicle?.id || "");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [nicOrPassport, setNicOrPassport] = useState("");

  // Dates & locations
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnDate, setReturnDate] = useState("");
  const [returnTime, setReturnTime] = useState("18:00");
  const [pickupLocation, setPickupLocation] = useState("");
  const [returnLocation, setReturnLocation] = useState("");

  // Tourism
  const [passengerCount, setPassengerCount] = useState("4");
  const [destination, setDestination] = useState("");
  const [tripType, setTripType] = useState("Airport Transfer");

  // Events
  const [eventType, setEventType] = useState("Wedding Car Hire");
  const [eventLocation, setEventLocation] = useState("");
  const [duration, setDuration] = useState("8 Hours");

  // Common
  const [notes, setNotes] = useState("");
  const [nicFront, setNicFront] = useState<File | null>(null);
  const [nicBack, setNicBack] = useState<File | null>(null);
  const [documentConsent, setDocumentConsent] = useState(true);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmittedResult | null>(null);

  const selectedVehicle = serviceVehicles.find((v) => v.id === vehicleId) || initialVehicle;

  async function handleFinalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerName.trim() || !customerPhone.trim()) {
      setError("Please enter your full name and phone/WhatsApp number.");
      return;
    }

    if (service === "rent-a-car" && !reviewConfirmed) {
      setError("Please confirm that your details are accurate before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("service", service);
      fd.append("vehicleId", selectedVehicle?.id || "");
      fd.append("vehicleName", selectedVehicle?.name || "");
      fd.append("customerName", customerName);
      fd.append("customerPhone", customerPhone);
      fd.append("customerEmail", customerEmail);
      fd.append("customerAddress", customerAddress);
      fd.append("nicOrPassport", nicOrPassport);
      fd.append("pickupDate", pickupDate);
      fd.append("pickupTime", pickupTime);
      fd.append("returnDate", returnDate);
      fd.append("returnTime", returnTime);
      fd.append("pickupLocation", pickupLocation);
      fd.append("returnLocation", returnLocation);
      fd.append("passengerCount", passengerCount);
      fd.append("destination", destination);
      fd.append("tripType", tripType);
      fd.append("eventType", eventType);
      fd.append("eventLocation", eventLocation);
      fd.append("duration", duration);
      fd.append("notes", notes);
      fd.append("documentConsent", String(documentConsent));
      if (nicFront) fd.append("nicFront", nicFront);
      if (nicBack) fd.append("nicBack", nicBack);

      const res = await fetch("/api/bookings", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as SubmittedResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not submit your booking request.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  // Confirmation / WhatsApp Handoff Screen
  if (result) {
    const waMessage = buildBookingWhatsAppMessage(result.booking);
    const waHref = buildWhatsAppUrl(
      result.whatsappNumber || whatsappFallback,
      waMessage
    );

    return (
      <div
        id="booking-form"
        className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-10"
      >
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                Inquiry Saved Securely
              </p>
              <h3 className="font-serif text-2xl font-semibold text-ink">
                Reference: {result.booking.reference}
              </h3>
            </div>
          </div>
          <span className="rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-bold text-accent-dark">
            Status: {result.booking.status}
          </span>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-ink-muted">
          Thank you, <strong className="text-ink">{result.booking.customerName}</strong>! Your request for{" "}
          <strong className="text-ink">{result.booking.vehicleName}</strong> has been saved in our system. Now continue to WhatsApp to send your preformatted booking summary directly to our team.
        </p>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Important WhatsApp notice:</strong> Opening WhatsApp prefills your request message but does not automatically send it — please review and press <strong>Send</strong> inside WhatsApp. Any uploaded ID files are already stored privately on our server (never embedded in the summary PDF or public URLs).
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 rounded-full bg-whatsapp px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-whatsapp/20 transition hover:brightness-105"
          >
            <MessageCircle className="h-5 w-5" />
            Continue to WhatsApp
          </a>
          <a
            href={result.pdfUrl}
            className="inline-flex items-center gap-2 rounded-full border border-ink bg-white px-6 py-3.5 text-sm font-semibold text-ink transition hover:bg-surface-alt"
          >
            <Download className="h-4 w-4" />
            Download PDF Summary
          </a>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setStep(0);
              setReviewConfirmed(false);
            }}
            className="rounded-full px-5 py-3.5 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            Submit another request
          </button>
        </div>
      </div>
    );
  }

  // Rent a Car: 5-step mobile-first wizard
  if (service === "rent-a-car") {
    const canGoNext = () => {
      if (step === 0) return Boolean(vehicleId);
      if (step === 1) return Boolean(customerName.trim() && customerPhone.trim());
      if (step === 2) return Boolean(pickupDate && returnDate);
      return true;
    };

    return (
      <div
        id="booking-form"
        className="rounded-3xl border border-border-soft bg-white p-5 shadow-sm sm:p-8"
      >
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
            5-Step Rental Request
          </p>
          <h3 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            Request Your Suzuki Wagon R
          </h3>
        </div>

        {/* Stepper */}
        <div className="mb-8 flex items-center justify-between gap-1 overflow-x-auto pb-2">
          {RENT_STEPS.map((label, idx) => {
            const done = idx < step;
            const current = idx === step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                className="flex items-center gap-2 shrink-0"
              >
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition",
                    done
                      ? "bg-forest text-white"
                      : current
                        ? "bg-ink text-accent"
                        : "bg-surface-alt text-ink-muted"
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span
                  className={cn(
                    "text-xs font-semibold hidden sm:inline",
                    current ? "text-ink" : "text-ink-muted"
                  )}
                >
                  {label}
                </span>
                {idx < RENT_STEPS.length - 1 && (
                  <span className="mx-1 h-[1px] w-4 bg-border-soft sm:w-8" />
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleFinalSubmit}>
          {/* Step 0: Vehicle */}
          {step === 0 && (
            <div className="space-y-4">
              <p className="text-sm font-medium text-ink-muted">
                Choose your preferred Suzuki Wagon R vehicle:
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {serviceVehicles.map((v) => {
                  const selected = v.id === vehicleId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVehicleId(v.id)}
                      className={cn(
                        "flex flex-col overflow-hidden rounded-2xl border-2 text-left transition",
                        selected
                          ? "border-forest bg-surface shadow-sm"
                          : "border-border-soft bg-white hover:border-ink/30"
                      )}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-alt">
                        <img src={v.image} alt={v.name} className="h-full w-full object-cover" />
                        {selected && (
                          <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-forest text-white shadow">
                            <Check className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <p className="font-serif text-lg font-semibold text-ink">{v.name}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{v.specs.color} · {v.specs.transmission} · {v.specs.fuelType}</p>
                        <p className="mt-2 text-xs font-bold text-forest">{v.startingPrice} {v.priceUnit}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Customer */}
          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Full Name *
                </label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="John Perera"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Contact / WhatsApp Number *
                </label>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="07X XXX XXXX"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Email Address
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  NIC / Passport Number
                </label>
                <input
                  type="text"
                  value={nicOrPassport}
                  onChange={(e) => setNicOrPassport(e.target.value)}
                  placeholder="Optional / where required"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Residential Address
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Street, City"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
            </div>
          )}

          {/* Step 2: Rental Details */}
          {step === 2 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Pickup Date *
                </label>
                <input
                  required
                  type="date"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Pickup Time
                </label>
                <input
                  type="time"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Return Date *
                </label>
                <input
                  required
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Return Time
                </label>
                <input
                  type="time"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Pickup Location
                </label>
                <input
                  type="text"
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                  placeholder="Colombo / Office / Address"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Return Location
                </label>
                <input
                  type="text"
                  value={returnLocation}
                  onChange={(e) => setReturnLocation(e.target.value)}
                  placeholder="Colombo / Same as pickup"
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Additional Requirements
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Child seat, delivery request, outstation plans..."
                  className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
                />
              </div>
            </div>
          )}

          {/* Step 3: Documents */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl bg-forest/5 border border-forest/15 p-4 text-xs leading-relaxed text-forest">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Private & Secure Storage</p>
                  <p className="mt-0.5 text-ink-muted">
                    Uploaded NIC/passport copies are stored in a private server directory separate from public website galleries. Only authorized staff can view them for verification. You may also skip now and share at vehicle handover if preferred.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FilePreviewBox
                  label="NIC / Passport Front"
                  file={nicFront}
                  onSelect={setNicFront}
                  onRemove={() => setNicFront(null)}
                  hint="JPG, PNG, or PDF (max 5 MB)"
                />
                <FilePreviewBox
                  label="NIC / Passport Back"
                  file={nicBack}
                  onSelect={setNicBack}
                  onRemove={() => setNicBack(null)}
                  hint="JPG, PNG, or PDF (max 5 MB)"
                />
              </div>
              <label className="flex items-start gap-3 pt-2 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={documentConsent}
                  onChange={(e) => setDocumentConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-forest"
                />
                <span>
                  I consent to GA Tours securely storing these verification documents solely to process my rental inquiry in accordance with the Privacy Policy.
                </span>
              </label>
            </div>
          )}

          {/* Step 4: Review */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-surface p-5 border border-border-soft">
                <h4 className="text-xs font-bold uppercase tracking-wider text-accent-dark mb-4">
                  Review Your Rental Request
                </h4>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-ink-muted">Vehicle</dt>
                    <dd className="font-semibold text-ink">{selectedVehicle?.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Customer</dt>
                    <dd className="font-semibold text-ink">{customerName} ({customerPhone})</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Pickup</dt>
                    <dd className="font-semibold text-ink">{pickupDate} at {pickupTime}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Return</dt>
                    <dd className="font-semibold text-ink">{returnDate} at {returnTime}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Pickup / Return Location</dt>
                    <dd className="font-semibold text-ink">
                      {pickupLocation || "To confirm"} → {returnLocation || pickupLocation || "To confirm"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Documents Attached</dt>
                    <dd className="font-semibold text-ink">
                      {nicFront || nicBack
                        ? `${nicFront ? "NIC Front" : ""}${nicFront && nicBack ? " & " : ""}${nicBack ? "NIC Back" : ""}`
                        : "None (provide on confirmation)"}
                    </dd>
                  </div>
                </dl>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-border-soft bg-white p-4 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={reviewConfirmed}
                  onChange={(e) => setReviewConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-forest"
                />
                <span>
                  I confirm the above details are accurate and understand that submitting saves my inquiry and opens WhatsApp so I can press Send.
                </span>
              </label>
            </div>
          )}

          {/* Step Navigation Buttons */}
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-border-soft pt-6">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-soft px-5 py-2.5 text-xs font-semibold text-ink transition hover:border-ink disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>

            {step < RENT_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  if (!canGoNext()) {
                    setError("Please complete the required fields before continuing.");
                    return;
                  }
                  setError(null);
                  setStep((s) => s + 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-6 py-3 text-xs font-semibold text-white transition hover:bg-forest"
              >
                Next Step
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-whatsapp px-6 py-3 text-xs font-semibold text-white shadow-md shadow-whatsapp/20 transition hover:brightness-105 disabled:opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                {submitting ? "Saving Inquiry..." : "Submit & Continue to WhatsApp"}
              </button>
            )}
          </div>
        </form>
      </div>
    );
  }

  // Tourism OR Wedding & Events streamlined form
  const isTourism = service === "tourism";
  return (
    <form
      id="booking-form"
      onSubmit={handleFinalSubmit}
      className="rounded-3xl border border-border-soft bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-dark">
          {isTourism ? "Tourism Trip Inquiry" : "Custom Event Quotation"}
        </p>
        <h3 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          {isTourism ? "Plan Your Private Journey" : "Request an Event Quotation"}
        </h3>
        <p className="mt-1.5 text-sm text-ink-muted">
          {isTourism
            ? "Share your itinerary and preferred vehicle. We will save your inquiry and prepare a WhatsApp message for quick confirmation."
            : "Wedding and event hires are tailored to your route and schedule. Submit your details to receive a personalized quotation."}
        </p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{error}</p>
        </div>
      )}

      {/* Vehicle Selection Pills */}
      <div className="mb-6">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Preferred Vehicle
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {serviceVehicles.map((v) => {
            const active = v.id === vehicleId;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setVehicleId(v.id)}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition",
                  active ? "border-forest bg-surface" : "border-border-soft bg-white hover:border-ink/30"
                )}
              >
                <img
                  src={v.image}
                  alt={v.name}
                  className="h-14 w-20 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{v.name}</p>
                  <p className="truncate text-xs text-ink-muted">{v.specs.capacity} · {v.specs.color}</p>
                </div>
                {active && (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Full Name *
          </label>
          <input
            required
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Phone / WhatsApp *
          </label>
          <input
            required
            type="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="07X XXX XXXX / +94..."
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Email Address
          </label>
          <input
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>

        {isTourism ? (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Trip Type
              </label>
              <select
                value={tripType}
                onChange={(e) => setTripType(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              >
                <option>Airport Transfer</option>
                <option>Family Trip</option>
                <option>Day Tour</option>
                <option>Hotel Transfer</option>
                <option>Multi-Day Island Tour</option>
                <option>Long-Distance Journey</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Passenger Count
              </label>
              <input
                type="number"
                min={1}
                max={14}
                value={passengerCount}
                onChange={(e) => setPassengerCount(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Pickup Location
              </label>
              <input
                type="text"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="e.g. CMB Airport / Colombo"
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Destination / Route
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Kandy, Ella, Galle"
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Travel Date
              </label>
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Return Date (Optional)
              </label>
              <input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Event Type
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              >
                <option>Wedding Car Hire</option>
                <option>Bridal Transport</option>
                <option>Photography Transport</option>
                <option>VIP Travel</option>
                <option>Corporate Event</option>
                <option>Anniversary / Special Occasion</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Event Date
              </label>
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Event Venue / Location
              </label>
              <input
                type="text"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Hotel / City"
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Pickup Location
              </label>
              <input
                type="text"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="Residence / Salon / Hotel"
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Required Duration
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 6 Hours / Full Day (6:30 AM – 4:00 PM)"
                className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
              />
            </div>
          </>
        )}

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {isTourism ? "Itinerary / Special Requirements" : "Special Arrangements / Ribbon Styling"}
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isTourism
                ? "Luggage details, flight number, child seat, preferred stops..."
                : "Floral ribbon preferences, multiple pickup stops, photography locations..."
            }
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-whatsapp px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-whatsapp/20 transition hover:brightness-105 disabled:opacity-60 sm:w-auto"
      >
        <MessageCircle className="h-5 w-5" />
        {submitting
          ? "Saving Request..."
          : isTourism
            ? "Submit & Continue to WhatsApp"
            : "Request Quotation via WhatsApp"}
      </button>
    </form>
  );
}
