"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { Booking, Vehicle } from "@/types/cms";
import {
  buildBookingWhatsAppMessage,
  buildWhatsAppUrl,
  formatFileSize,
} from "@/lib/utils";
import styles from "./RentACar.module.css";

export interface RentalPreset {
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
  days: number;
  dailyRate: number;
  cutoutMap: Record<string, string>;
}

interface SubmittedResult {
  booking: Booking;
  whatsappNumber: string;
  pdfUrl: string;
}

const PICKUP_HUBS = [
  "Ambalangoda Office",
  "Colombo",
  "Bandaranaike Airport (CMB)",
  "Galle",
  "Other location",
];

function UploadField({
  label,
  hint,
  file,
  onSelect,
  onRemove,
}: {
  label: string;
  hint: string;
  file: File | null;
  onSelect: (f: File) => void;
  onRemove: () => void;
}) {
  const previewUrl = useMemo(() => {
    if (!file || !file.type.startsWith("image/")) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  return (
    <div className="rounded-2xl border border-dashed border-neutral-300 bg-[#faf8f4] p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-neutral-800">
          {label}
        </span>
        {file && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 rounded-full bg-neutral-200/80 px-2.5 py-1 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-300"
          >
            <X className="h-3 w-3" />
            Remove
          </button>
        )}
      </div>

      {!file ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 py-6 text-center transition hover:border-neutral-400">
          <Upload className="mb-2 h-5 w-5 text-neutral-600" />
          <p className="text-xs font-semibold text-neutral-900">
            Tap to upload file
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">{hint}</p>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              if (chosen) onSelect(chosen);
            }}
          />
        </label>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={label}
              className="h-14 w-18 shrink-0 rounded-lg border border-neutral-200 object-cover"
            />
          ) : (
            <div className="flex h-14 w-18 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
              <FileText className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-neutral-900">
              {file.name}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {formatFileSize(file.size)} / Private verification upload
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const TOTAL_STEPS = 5;

export function GuidedRentalReservation({
  vehicles,
  preset,
  onSelectVehicle,
  whatsappFallback,
}: {
  vehicles: Vehicle[];
  preset: RentalPreset;
  onSelectVehicle: (id: string) => void;
  whatsappFallback: string;
}) {
  const [step, setStep] = useState(0);

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [nicOrPassport, setNicOrPassport] = useState("");

  // Rental details (synced from preset whenever calculator/showroom updates them)
  const [pickupDate, setPickupDate] = useState(preset.pickupDate);
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnDate, setReturnDate] = useState(preset.returnDate);
  const [returnTime, setReturnTime] = useState("18:00");
  const [pickupChoice, setPickupChoice] = useState("Ambalangoda Office");
  const [pickupCustom, setPickupCustom] = useState("");
  const [returnLocation, setReturnLocation] = useState("");
  const [notes, setNotes] = useState("");

  // Documents
  const [nicFront, setNicFront] = useState<File | null>(null);
  const [nicBack, setNicBack] = useState<File | null>(null);
  const [documentConsent, setDocumentConsent] = useState(true);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmittedResult | null>(null);

  useEffect(() => {
    setPickupDate(preset.pickupDate);
    setReturnDate(preset.returnDate);
  }, [preset.pickupDate, preset.returnDate]);

  const selectedVehicle =
    vehicles.find((v) => v.id === preset.vehicleId) || vehicles[0];

  const resolvedPickupLocation =
    pickupChoice === "Other location" ? pickupCustom.trim() : pickupChoice;

  const computedDays = useMemo(() => {
    if (!pickupDate || !returnDate) return preset.days;
    const start = new Date(`${pickupDate}T12:00:00`);
    const end = new Date(`${returnDate}T12:00:00`);
    const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
    return diff > 0 ? diff : preset.days;
  }, [pickupDate, returnDate, preset.days]);

  const estimatedTotal = computedDays * preset.dailyRate;

  function validateStep(idx: number): string | null {
    if (idx === 0) {
      if (!customerName.trim() || !customerPhone.trim()) {
        return "Please enter your full name and phone or WhatsApp number.";
      }
    }
    if (idx === 1) {
      if (!customerAddress.trim() || !nicOrPassport.trim()) {
        return "Please enter your residential address and NIC or passport number.";
      }
    }
    if (idx === 2) {
      if (!pickupDate || !returnDate) {
        return "Please confirm your pickup and return dates.";
      }
      if (!resolvedPickupLocation) {
        return "Please select or enter a pickup location.";
      }
    }
    if (idx === 3) {
      if (!documentConsent) {
        return "Please confirm document privacy consent to proceed.";
      }
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
  }

  function handleBack() {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  }

  async function handleSubmit() {
    setError(null);
    if (!reviewConfirmed) {
      setError("Please confirm that your reservation details are accurate.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("service", "rent-a-car");
      fd.append("vehicleId", selectedVehicle?.id || "");
      fd.append("vehicleName", selectedVehicle?.name || "");
      fd.append("customerName", customerName.trim());
      fd.append("customerPhone", customerPhone.trim());
      fd.append("customerEmail", customerEmail.trim());
      fd.append("customerAddress", customerAddress.trim());
      fd.append("nicOrPassport", nicOrPassport.trim());
      fd.append("pickupDate", pickupDate);
      fd.append("pickupTime", pickupTime);
      fd.append("returnDate", returnDate);
      fd.append("returnTime", returnTime);
      fd.append("pickupLocation", resolvedPickupLocation);
      fd.append("returnLocation", returnLocation.trim() || resolvedPickupLocation);
      fd.append("notes", notes.trim());
      fd.append("documentConsent", String(documentConsent));
      if (nicFront) fd.append("nicFront", nicFront);
      if (nicBack) fd.append("nicBack", nicBack);

      const res = await fetch("/api/bookings", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as SubmittedResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit your reservation request.");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    const waMessage = buildBookingWhatsAppMessage(result.booking);
    const waHref = buildWhatsAppUrl(
      result.whatsappNumber || whatsappFallback,
      waMessage
    );

    return (
      <div className={styles.reservationCard}>
        <div className={styles.resLeft}>
          <div className={styles.resStepAnim}>
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className={styles.resQuestion}>
              Reference {result.booking.reference}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">
              Your self-drive rental request has been recorded. Download your PDF
              summary or continue directly on WhatsApp to confirm availability and
              handover details with our team.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
              >
                <MessageCircle className="h-4 w-4" />
                Confirm via WhatsApp
              </a>
              <a
                href={result.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.secondaryBtn}
              >
                <Download className="h-4 w-4" />
                Download PDF Summary
              </a>
            </div>
          </div>
        </div>

        <div className={styles.resRight}>
          <img
            src={preset.cutoutMap[selectedVehicle?.id] || selectedVehicle?.image}
            alt={selectedVehicle?.name}
            className="mx-auto max-h-44 w-auto object-contain"
          />
          <ul className={styles.summaryList}>
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>Vehicle</span>
              <span className={styles.summaryVal}>{result.booking.vehicleName}</span>
            </li>
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>Dates</span>
              <span className={styles.summaryVal}>
                {result.booking.pickupDate} → {result.booking.returnDate}
              </span>
            </li>
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>Pickup</span>
              <span className={styles.summaryVal}>
                {result.booking.pickupLocation}
              </span>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  const progress = Math.round(((step + 1) / TOTAL_STEPS) * 100);

  return (
    <div className={styles.reservationCard}>
      {/* Left: One guided step at a time */}
      <div className={styles.resLeft}>
        <div>
          <div className={styles.resProgress}>
            <div
              className={styles.resTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className={styles.resFill}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className={styles.resStepLabel}>
              Step {step + 1} of {TOTAL_STEPS}
            </span>
          </div>

          <div key={step} className={styles.resStepAnim}>
            {step === 0 && (
              <>
                <h3 className={styles.resQuestion}>Who is renting the vehicle?</h3>
                <p className="mt-2 text-sm text-neutral-600">
                  Your selected vehicle and dates are already loaded on the right.
                </p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="res-name" className={styles.fieldLabel}>
                      Full name *
                    </label>
                    <input
                      id="res-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your full name"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-phone" className={styles.fieldLabel}>
                      Phone / WhatsApp *
                    </label>
                    <input
                      id="res-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+94 7X XXX XXXX"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-email" className={styles.fieldLabel}>
                      Email (optional)
                    </label>
                    <input
                      id="res-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={styles.input}
                    />
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <h3 className={styles.resQuestion}>
                  Driver verification details
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  Required for self-drive vehicle release and agreement preparation.
                </p>
                <div className="mt-5 grid gap-4">
                  <div>
                    <label htmlFor="res-nic" className={styles.fieldLabel}>
                      NIC or Passport Number *
                    </label>
                    <input
                      id="res-nic"
                      type="text"
                      value={nicOrPassport}
                      onChange={(e) => setNicOrPassport(e.target.value)}
                      placeholder="National ID or Passport number"
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-address" className={styles.fieldLabel}>
                      Residential Address *
                    </label>
                    <input
                      id="res-address"
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="Street, city"
                      className={styles.input}
                    />
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className={styles.resQuestion}>
                  Confirm pickup & return details
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  Dates from the calculator are preserved — adjust if needed.
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="res-pdate" className={styles.fieldLabel}>
                      Pickup Date *
                    </label>
                    <input
                      id="res-pdate"
                      type="date"
                      value={pickupDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => setPickupDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-ptime" className={styles.fieldLabel}>
                      Pickup Time
                    </label>
                    <input
                      id="res-ptime"
                      type="time"
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-rdate" className={styles.fieldLabel}>
                      Return Date *
                    </label>
                    <input
                      id="res-rdate"
                      type="date"
                      value={returnDate}
                      min={pickupDate || new Date().toISOString().split("T")[0]}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-rtime" className={styles.fieldLabel}>
                      Return Time
                    </label>
                    <input
                      id="res-rtime"
                      type="time"
                      value={returnTime}
                      onChange={(e) => setReturnTime(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <span className={styles.fieldLabel}>Pickup Location *</span>
                  <div className={styles.chipRow}>
                    {PICKUP_HUBS.map((hub) => (
                      <button
                        key={hub}
                        type="button"
                        onClick={() => setPickupChoice(hub)}
                        className={`${styles.choiceChip} ${
                          pickupChoice === hub ? styles.choiceChipActive : ""
                        }`}
                      >
                        {hub}
                      </button>
                    ))}
                  </div>
                  {pickupChoice === "Other location" && (
                    <input
                      type="text"
                      value={pickupCustom}
                      onChange={(e) => setPickupCustom(e.target.value)}
                      placeholder="Enter pickup address or landmark"
                      className={`${styles.input} mt-3`}
                    />
                  )}
                </div>

                <div className="mt-4">
                  <label htmlFor="res-rloc" className={styles.fieldLabel}>
                    Return Location (leave blank if same)
                  </label>
                  <input
                    id="res-rloc"
                    type="text"
                    value={returnLocation}
                    onChange={(e) => setReturnLocation(e.target.value)}
                    placeholder="Same as pickup location"
                    className={styles.input}
                  />
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h3 className={styles.resQuestion}>
                  Private ID document upload
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  Stored privately in an access-controlled directory for rental
                  verification only—never public or embedded in PDFs.
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <UploadField
                    label="NIC / Passport Front"
                    hint="JPG, PNG or PDF / max 5 MB"
                    file={nicFront}
                    onSelect={setNicFront}
                    onRemove={() => setNicFront(null)}
                  />
                  <UploadField
                    label="NIC / Driving License Back"
                    hint="JPG, PNG or PDF / max 5 MB"
                    file={nicBack}
                    onSelect={setNicBack}
                    onRemove={() => setNicBack(null)}
                  />
                </div>

                <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-neutral-600">
                  <input
                    type="checkbox"
                    checked={documentConsent}
                    onChange={(e) => setDocumentConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded"
                  />
                  <span>
                    I consent to GA Tours storing these verification documents
                    privately for rental eligibility review.
                  </span>
                </label>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className={styles.resQuestion}>Review & submit request</h3>
                <p className="mt-2 text-sm text-neutral-600">
                  Submitting saves your booking inquiry and prepares your PDF
                  summary and WhatsApp confirmation message.
                </p>

                <div className="mt-4">
                  <label htmlFor="res-notes" className={styles.fieldLabel}>
                    Optional notes
                  </label>
                  <textarea
                    id="res-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Flight number, preferred handover note, etc."
                    className={styles.input}
                  />
                </div>

                <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-neutral-700">
                  <input
                    type="checkbox"
                    checked={reviewConfirmed}
                    onChange={(e) => setReviewConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded"
                  />
                  <span>
                    I confirm the details above are accurate and understand that
                    final pricing & availability are confirmed by GA Tours.
                  </span>
                </label>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>

        <div className={styles.resControls}>
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 disabled:opacity-35"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className={styles.primaryBtn}
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className={styles.primaryBtn}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit Reservation
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Right: Selected vehicle & live reservation summary */}
      <aside className={styles.resRight} aria-label="Live reservation summary">
        <div className="flex flex-wrap gap-2">
          {vehicles.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onSelectVehicle(v.id)}
              className={`${styles.choiceChip} ${
                v.id === selectedVehicle?.id ? styles.choiceChipActive : ""
              }`}
            >
              {v.shortName} / {v.specs.color}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center py-2">
          <img
            src={preset.cutoutMap[selectedVehicle?.id] || selectedVehicle?.image}
            alt={selectedVehicle?.name}
            className="max-h-40 w-auto object-contain drop-shadow-md"
          />
        </div>

        <ul className={styles.summaryList}>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>Model</span>
            <span className={styles.summaryVal}>{selectedVehicle?.name}</span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>Color</span>
            <span className={styles.summaryVal}>{selectedVehicle?.specs.color}</span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>Dates</span>
            <span className={styles.summaryVal}>
              {pickupDate || "Not set"} → {returnDate || "Not set"}
            </span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>Duration</span>
            <span className={styles.summaryVal}>
              {computedDays} {computedDays === 1 ? "day" : "days"}
            </span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>Estimated Total</span>
            <span className={styles.summaryVal}>
              LKR {estimatedTotal.toLocaleString("en-US")}
            </span>
          </li>
          {resolvedPickupLocation && (
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>Pickup</span>
              <span className={styles.summaryVal}>{resolvedPickupLocation}</span>
            </li>
          )}
          {customerName.trim() && (
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>Customer</span>
              <span className={styles.summaryVal}>{customerName.trim()}</span>
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-start gap-2 rounded-xl bg-[#f0ebe2] p-3 text-[11.5px] leading-relaxed text-neutral-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4b5642]" />
          <span>
            Indicative estimate only. Final quotation and refundable security
            deposit are confirmed directly by GA Tours.
          </span>
        </div>
      </aside>
    </div>
  );
}
