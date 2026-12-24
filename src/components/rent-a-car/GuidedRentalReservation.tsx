"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { Vehicle } from "@/types/cms";
import { buildWhatsAppUrl, formatFileSize } from "@/lib/utils";
import { DEFAULT_RENT_CAR_PAGE, fillText, type RentCarPageContent } from "@/lib/rentCarPage";
import styles from "./RentACar.module.css";

export interface RentalPreset {
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
  days: number;
  /** null = this vehicle has no price ("Price on request"). */
  dailyRate: number | null;
  cutoutMap: Record<string, string>;
}

interface SubmittedResult {
  reference: string;
  whatsappMessage: string;
  vehicleName: string;
  pickupDate: string;
  returnDate: string;
  pickupLocation: string;
  hasDocs: boolean;
}

function UploadField({
  label,
  hint,
  file,
  onSelect,
  onRemove,
  tapLabel,
  removeLabel,
  privateLabel,
}: {
  label: string;
  hint: string;
  tapLabel: string;
  removeLabel: string;
  privateLabel: string;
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
            {removeLabel}
          </button>
        )}
      </div>

      {!file ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 py-6 text-center transition hover:border-neutral-400">
          <Upload className="mb-2 h-5 w-5 text-neutral-600" />
          <p className="text-xs font-semibold text-neutral-900">
            {tapLabel}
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
              {formatFileSize(file.size)} / {privateLabel}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const TOTAL_STEPS = 5;

/** Use the admin's default time only when it looks like HH:MM, so the time picker never gets a bad value. */
function timeOr(value: string, fallback: string): string {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim()) ? value.trim() : fallback;
}

export function GuidedRentalReservation({
  vehicles,
  preset,
  onSelectVehicle,
  whatsappFallback,
  content,
}: {
  vehicles: Vehicle[];
  preset: RentalPreset;
  onSelectVehicle: (id: string) => void;
  whatsappFallback: string;
  content?: RentCarPageContent;
}) {
  const t = content ?? DEFAULT_RENT_CAR_PAGE;
  const pickupHubs = useMemo(() => {
    const list = t.pickupHubs.split("\n").map((x) => x.trim()).filter(Boolean);
    return list.length > 0 ? list : DEFAULT_RENT_CAR_PAGE.pickupHubs.split("\n");
  }, [t.pickupHubs]);
  const otherLabel = t.pickupOtherLabel;
  const [step, setStep] = useState(0);

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [nicOrPassport, setNicOrPassport] = useState("");

  // Rental details (synced from preset whenever calculator/showroom updates them)
  const [pickupDate, setPickupDate] = useState(preset.pickupDate);
  const [pickupTime, setPickupTime] = useState(timeOr(t.defaultPickupTime, "09:00"));
  const [returnDate, setReturnDate] = useState(preset.returnDate);
  const [returnTime, setReturnTime] = useState(timeOr(t.defaultReturnTime, "18:00"));
  const [pickupChoice, setPickupChoice] = useState("");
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
    pickupChoice === otherLabel ? pickupCustom.trim() : pickupChoice || pickupHubs[0];

  const computedDays = useMemo(() => {
    if (!pickupDate || !returnDate) return preset.days;
    const start = new Date(`${pickupDate}T12:00:00`);
    const end = new Date(`${returnDate}T12:00:00`);
    const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
    return diff > 0 ? diff : preset.days;
  }, [pickupDate, returnDate, preset.days]);

  const estimatedTotal = preset.dailyRate === null ? null : computedDays * preset.dailyRate;
  const estimatedCurrency = t.calcCurrency;

  function validateStep(idx: number): string | null {
    if (idx === 0) {
      if (!customerName.trim() || !customerPhone.trim()) {
        return t.errNamePhone;
      }
    }
    if (idx === 1) {
      if (!customerAddress.trim() || !nicOrPassport.trim()) {
        return t.errNicAddress;
      }
    }
    if (idx === 2) {
      if (!pickupDate || !returnDate) {
        return t.errDates;
      }
      if (!resolvedPickupLocation) {
        return t.errPickup;
      }
    }
    if (idx === 3) {
      if (!documentConsent) {
        return t.errConsent;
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
      setError(t.errConfirm);
      return;
    }

    setSubmitting(true);
    try {
      const reference = `${t.referencePrefix.trim() || "GAT-RNT"}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const vehicleName = selectedVehicle?.name || "";
      const hasDocs = Boolean(nicFront || nicBack);
      const whatsappMessage = [
        t.whatsappGreeting,
        `${t.msgRef}: ${reference}`,
        vehicleName ? `${t.msgVehicle}: ${vehicleName}` : "",
        `${t.msgDates}: ${pickupDate} ${pickupTime} -> ${returnDate} ${returnTime}`,
        `${t.msgPickup}: ${resolvedPickupLocation}`,
        `${t.msgReturn}: ${returnLocation.trim() || resolvedPickupLocation}`,
        `${t.msgName}: ${customerName.trim()}`,
        `${t.msgPhone}: ${customerPhone.trim()}`,
        customerEmail.trim() ? `${t.msgEmail}: ${customerEmail.trim()}` : "",
        customerAddress.trim() ? `${t.msgAddress}: ${customerAddress.trim()}` : "",
        nicOrPassport.trim() ? `${t.msgNic}: ${nicOrPassport.trim()}` : "",
        hasDocs ? t.msgDocsNote : "",
        notes.trim() ? `${t.msgNotes}: ${notes.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      setResult({
        reference,
        whatsappMessage,
        vehicleName,
        pickupDate,
        returnDate,
        pickupLocation: resolvedPickupLocation,
        hasDocs,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    const waHref = buildWhatsAppUrl(whatsappFallback, result.whatsappMessage);

    return (
      <div className={styles.reservationCard}>
        <div className={styles.resLeft}>
          <div className={styles.resStepAnim}>
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className={styles.resQuestion}>
              {t.successRefLabel} {result.reference}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">
              {t.successText}
              {result.hasDocs ? ` ${t.successDocsNote}` : ""}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
              >
                <MessageCircle className="h-4 w-4" />
                {t.successButton}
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
              <span className={styles.summaryKey}>{t.sumVehicle}</span>
              <span className={styles.summaryVal}>{result.vehicleName}</span>
            </li>
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>{t.sumDates}</span>
              <span className={styles.summaryVal}>
                {result.pickupDate} → {result.returnDate}
              </span>
            </li>
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>{t.sumPickup}</span>
              <span className={styles.summaryVal}>
                {result.pickupLocation}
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
              {fillText(t.stepLabel, { step: step + 1, total: TOTAL_STEPS })}
            </span>
          </div>

          <div key={step} className={styles.resStepAnim}>
            {step === 0 && (
              <>
                <h3 className={styles.resQuestion}>{t.step0Title}</h3>
                <p className="mt-2 text-sm text-neutral-600">
                  {t.step0Text}
                </p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="res-name" className={styles.fieldLabel}>
                      {t.nameLabel}
                    </label>
                    <input
                      id="res-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-phone" className={styles.fieldLabel}>
                      {t.phoneLabel}
                    </label>
                    <input
                      id="res-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={t.phonePlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-email" className={styles.fieldLabel}>
                      {t.emailLabel}
                    </label>
                    <input
                      id="res-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder={t.emailPlaceholder}
                      className={styles.input}
                    />
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <h3 className={styles.resQuestion}>
                  {t.step1Title}
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  {t.step1Text}
                </p>
                <div className="mt-5 grid gap-4">
                  <div>
                    <label htmlFor="res-nic" className={styles.fieldLabel}>
                      {t.nicLabel}
                    </label>
                    <input
                      id="res-nic"
                      type="text"
                      value={nicOrPassport}
                      onChange={(e) => setNicOrPassport(e.target.value)}
                      placeholder={t.nicPlaceholder}
                      className={styles.input}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-address" className={styles.fieldLabel}>
                      {t.addressLabel}
                    </label>
                    <input
                      id="res-address"
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder={t.addressPlaceholder}
                      className={styles.input}
                    />
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className={styles.resQuestion}>
                  {t.step2Title}
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  {t.step2Text}
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="res-pdate" className={styles.fieldLabel}>
                      {t.pickupDateLabel}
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
                      {t.pickupTimeLabel}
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
                      {t.returnDateLabel}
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
                      {t.returnTimeLabel}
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
                  <span className={styles.fieldLabel}>{t.pickupLocationLabel}</span>
                  <div className={styles.chipRow}>
                    {[...pickupHubs, otherLabel].map((hub) => (
                      <button
                        key={hub}
                        type="button"
                        onClick={() => setPickupChoice(hub)}
                        className={`${styles.choiceChip} ${
                          (pickupChoice || pickupHubs[0]) === hub ? styles.choiceChipActive : ""
                        }`}
                      >
                        {hub}
                      </button>
                    ))}
                  </div>
                  {pickupChoice === otherLabel && (
                    <input
                      type="text"
                      value={pickupCustom}
                      onChange={(e) => setPickupCustom(e.target.value)}
                      placeholder={t.pickupOtherPlaceholder}
                      className={`${styles.input} mt-3`}
                    />
                  )}
                </div>

                <div className="mt-4">
                  <label htmlFor="res-rloc" className={styles.fieldLabel}>
                    {t.returnLocationLabel}
                  </label>
                  <input
                    id="res-rloc"
                    type="text"
                    value={returnLocation}
                    onChange={(e) => setReturnLocation(e.target.value)}
                    placeholder={t.returnLocationPlaceholder}
                    className={styles.input}
                  />
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h3 className={styles.resQuestion}>
                  {t.step3Title}
                </h3>
                <p className="mt-2 text-sm text-neutral-600">
                  {t.step3Text}
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <UploadField
                    label={t.uploadFrontLabel}
                    hint={t.uploadHint}
                    tapLabel={t.uploadTapLabel}
                    removeLabel={t.uploadRemoveLabel}
                    privateLabel={t.uploadPrivateLabel}
                    file={nicFront}
                    onSelect={setNicFront}
                    onRemove={() => setNicFront(null)}
                  />
                  <UploadField
                    label={t.uploadBackLabel}
                    hint={t.uploadHint}
                    tapLabel={t.uploadTapLabel}
                    removeLabel={t.uploadRemoveLabel}
                    privateLabel={t.uploadPrivateLabel}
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
                    {t.consentText}
                  </span>
                </label>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className={styles.resQuestion}>{t.step4Title}</h3>
                <p className="mt-2 text-sm text-neutral-600">
                  {t.step4Text}
                </p>

                <div className="mt-4">
                  <label htmlFor="res-notes" className={styles.fieldLabel}>
                    {t.notesLabel}
                  </label>
                  <textarea
                    id="res-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t.notesPlaceholder}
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
                    {t.confirmText}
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
            {t.backLabel}
          </button>

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className={styles.primaryBtn}
            >
              {t.continueLabel}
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
                  {t.submittingLabel}
                </>
              ) : (
                <>
                  {t.submitLabel}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Right: Selected vehicle & live reservation summary */}
      <aside className={styles.resRight} aria-label={t.ariaSummary}>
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
            <span className={styles.summaryKey}>{t.sumModel}</span>
            <span className={styles.summaryVal}>{selectedVehicle?.name}</span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>{t.sumColor}</span>
            <span className={styles.summaryVal}>{selectedVehicle?.specs.color}</span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>{t.sumDates}</span>
            <span className={styles.summaryVal}>
              {pickupDate || t.sumNotSet} → {returnDate || t.sumNotSet}
            </span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>{t.sumDuration}</span>
            <span className={styles.summaryVal}>
              {computedDays} {computedDays === 1 ? "day" : "days"}
            </span>
          </li>
          <li className={styles.summaryRow}>
            <span className={styles.summaryKey}>{t.sumTotal}</span>
            <span className={styles.summaryVal}>
              {estimatedTotal === null
                ? t.noPriceLabel
                : `${estimatedCurrency} ${estimatedTotal.toLocaleString("en-US")}`}
            </span>
          </li>
          {resolvedPickupLocation && (
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>{t.sumPickup}</span>
              <span className={styles.summaryVal}>{resolvedPickupLocation}</span>
            </li>
          )}
          {customerName.trim() && (
            <li className={styles.summaryRow}>
              <span className={styles.summaryKey}>{t.sumCustomer}</span>
              <span className={styles.summaryVal}>{customerName.trim()}</span>
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-start gap-2 rounded-xl bg-[#f0ebe2] p-3 text-[11.5px] leading-relaxed text-neutral-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4b5642]" />
          <span>
            {t.sumDisclaimer}
          </span>
        </div>
      </aside>
    </div>
  );
}
