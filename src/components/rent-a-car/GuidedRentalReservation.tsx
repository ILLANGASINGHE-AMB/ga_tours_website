"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { Vehicle } from "@/types/cms";
import { buildWhatsAppUrl, formatFileSize } from "@/lib/utils";
import { swatchFor } from "@/lib/vehicleColor";
import { customerTypeLabel, type CustomerType } from "@/lib/pricing";
import { DEFAULT_RENT_CAR_PAGE, fillText, type RentCarPageContent } from "@/lib/rentCarPage";
import {
  blurActiveFormField,
  captureFormScrollSnapshot,
  stabilizeFormStepScroll,
  type StepScrollSnapshot,
} from "@/lib/formScroll";
import styles from "./RentACar.module.css";

const MAX_NIC_PICKER_BYTES = 20 * 1024 * 1024; // Allow phone camera photos up to 20 MB
const DIRECT_MAX_BYTES = Math.round(4.5 * 1024 * 1024); // Supabase private bucket limit is 5 MB per file
const PROXY_TARGET_MAX_BYTES = Math.round(650 * 1024); // <= 650 KB per side (~1.3 MB combined) for proxy fallback
const ALLOWED_NIC_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const ALLOWED_NIC_EXT_RE = /\.(jpe?g|png)$/i;
const TOTAL_STEPS = 3;

export interface RentalPreset {
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
  days: number;
  /** null = this vehicle has no price ("Price on request"). */
  dailyRate: number | null;
  /** Currency code matching the selected Local/Foreign rate (e.g. "LKR", "USD"). */
  rateCurrency: string;
  animatedTotal: number;
  cutoutMap: Record<string, string>;
}

interface UploadedDocCache {
  frontFile: File;
  backFile: File;
  nicFrontUrl: string;
  nicBackUrl: string;
  expiresInHours: number;
  reference: string;
}

interface SubmittedResult {
  reference: string;
  whatsappMessage: string;
  waHref: string;
  vehicleName: string;
  pickupDate: string;
  returnDate: string;
  pickupLocation: string;
  expiresInHours: number;
}

function formatExpiryHoursLabel(hours: number): string {
  const safe = Math.max(1, Math.round(hours || 168));
  if (safe % 24 === 0) {
    const days = safe / 24;
    return days === 1 ? "1 day" : `${days} days`;
  }
  return safe === 1 ? "1 hour" : `${safe} hours`;
}

function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function validateNicFile(file: File): string | null {
  const typeOk =
    ALLOWED_NIC_TYPES.has(file.type.toLowerCase()) ||
    (!file.type && ALLOWED_NIC_EXT_RE.test(file.name));
  if (!typeOk) {
    return "Please upload a PNG or JPEG image only.";
  }
  if (file.size === 0) {
    return "The selected image file is empty.";
  }
  if (file.size > MAX_NIC_PICKER_BYTES) {
    return "Each NIC photo must be 20 MB or smaller.";
  }
  return null;
}

/**
 * Optimize a NIC PNG/JPEG in the browser when it exceeds `maxBytes`.
 * Keeps original file untouched whenever it already fits.
 */
async function optimizeNicImageForUpload(file: File, maxBytes: number): Promise<File> {
  if (file.size <= maxBytes) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read selected NIC image."));
      el.src = objectUrl;
    });

    const attempts = [
      { maxDim: 1800, quality: 0.86 },
      { maxDim: 1500, quality: 0.78 },
      { maxDim: 1280, quality: 0.68 },
      { maxDim: 1024, quality: 0.56 },
      { maxDim: 900, quality: 0.48 },
    ];
    const baseName = file.name.replace(/\.[^.]+$/, "") || "nic";
    let lastBlob: Blob | null = null;

    for (const { maxDim, quality } of attempts) {
      const natW = img.naturalWidth || 1;
      const natH = img.naturalHeight || 1;
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality)
      );
      if (blob) {
        lastBlob = blob;
        if (blob.size <= maxBytes) {
          return new File([blob], `${baseName}.jpg`, {
            type: "image/jpeg",
            lastModified: Date.now(),
          });
        }
      }
    }

    if (lastBlob) {
      return new File([lastBlob], `${baseName}.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });
    }
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function extForNicFile(file: File): "png" | "jpg" {
  if (file.type.toLowerCase() === "image/png" || /\.png$/i.test(file.name)) {
    return "png";
  }
  return "jpg";
}

function UploadField({
  id,
  label,
  hint,
  file,
  onSelect,
  onRemove,
  onInvalid,
  tapLabel,
  removeLabel,
}: {
  id: string;
  label: string;
  hint: string;
  tapLabel: string;
  removeLabel: string;
  file: File | null;
  onSelect: (f: File) => void;
  onRemove: () => void;
  onInvalid: (msg: string) => void;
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
    <div className="rounded-2xl border border-dashed border-neutral-300 bg-[#faf8f4] p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-800">
          {label}
        </span>
        {file && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-300"
          >
            <X className="h-3 w-3" />
            {removeLabel}
          </button>
        )}
      </div>

      {!file ? (
        <label
          htmlFor={id}
          className="relative flex cursor-pointer flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white px-3 py-4 text-center transition hover:border-[#4b5642]"
        >
          <Upload className="mb-1.5 h-4 w-4 text-neutral-600" />
          <p className="text-xs font-semibold text-neutral-900">{tapLabel}</p>
          <p className="mt-0.5 text-[11px] text-neutral-500">{hint}</p>
          <input
            id={id}
            type="file"
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            className="sr-only"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              if (!chosen) return;
              const err = validateNicFile(chosen);
              if (err) {
                onInvalid(err);
                return;
              }
              onSelect(chosen);
            }}
          />
        </label>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-2.5">
          {previewUrl && (
            <img
              src={previewUrl}
              alt={label}
              className="h-12 w-16 shrink-0 rounded-lg border border-neutral-200 object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-neutral-900">
              {file.name}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <Check className="h-3 w-3" />
              {formatFileSize(file.size)} · Ready
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function GuidedRentalReservation({
  vehicles,
  customerType,
  onCustomerTypeChange,
  preset,
  onSelectVehicle,
  onPickupChange,
  onReturnChange,
  onDaysChange,
  pickupInputRef,
  returnInputRef,
  durationInputRef,
  whatsappFallback,
  content,
}: {
  vehicles: Vehicle[];
  customerType: CustomerType;
  onCustomerTypeChange: (type: CustomerType) => void;
  preset: RentalPreset;
  onSelectVehicle: (id: string) => void;
  onPickupChange: (val: string) => void;
  onReturnChange: (val: string) => void;
  onDaysChange: (days: number) => void;
  pickupInputRef?: React.RefObject<HTMLInputElement | null>;
  returnInputRef?: React.RefObject<HTMLInputElement | null>;
  durationInputRef?: React.RefObject<HTMLInputElement | null>;
  whatsappFallback: string;
  content?: RentCarPageContent;
}) {
  const t = content ?? DEFAULT_RENT_CAR_PAGE;
  const pickupHubs = useMemo(() => {
    const list = t.pickupHubs
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    return list.length > 0 ? list : DEFAULT_RENT_CAR_PAGE.pickupHubs.split("\n");
  }, [t.pickupHubs]);
  const otherLabel = t.pickupOtherLabel;

  // Single-section 3-step state (0 = Estimate & Vehicle, 1 = Driver Details & NIC, 2 = Pickup & Notes)
  const [step, setStep] = useState<0 | 1 | 2>(0);

  // Step 2: Driver details & NIC (all required except Email)
  const [customerName, setCustomerName] = useState("");
  const [nicNumber, setNicNumber] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [nicFront, setNicFront] = useState<File | null>(null);
  const [nicBack, setNicBack] = useState<File | null>(null);
  const [customerEmail, setCustomerEmail] = useState("");

  // Step 3: Optional pickup preferences & special notes
  const [optionalPickupDate, setOptionalPickupDate] = useState(preset.pickupDate);
  const [optionalPickupTime, setOptionalPickupTime] = useState("");
  const [pickupChoice, setPickupChoice] = useState("");
  const [pickupCustom, setPickupCustom] = useState("");
  const [specialNotes, setSpecialNotes] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmittedResult | null>(null);

  const uploadedDocsRef = useRef<UploadedDocCache | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const scrollSnapshotRef = useRef<StepScrollSnapshot | null>(null);

  function prepareStepTransition() {
    blurActiveFormField();
    scrollSnapshotRef.current = captureFormScrollSnapshot(cardRef.current);
  }

  useLayoutEffect(() => {
    const snapshot = scrollSnapshotRef.current;
    if (!snapshot) return;
    scrollSnapshotRef.current = null;
    return stabilizeFormStepScroll(cardRef.current, snapshot);
  }, [step, result]);

  // Keep optional pickup date synced when user updates calculator in Step 1
  useEffect(() => {
    setOptionalPickupDate(preset.pickupDate);
  }, [preset.pickupDate]);

  const nicFrontPreview = useMemo(() => {
    if (!nicFront) return null;
    return URL.createObjectURL(nicFront);
  }, [nicFront]);

  const nicBackPreview = useMemo(() => {
    if (!nicBack) return null;
    return URL.createObjectURL(nicBack);
  }, [nicBack]);

  useEffect(() => {
    return () => {
      if (nicFrontPreview) URL.revokeObjectURL(nicFrontPreview);
    };
  }, [nicFrontPreview]);

  useEffect(() => {
    return () => {
      if (nicBackPreview) URL.revokeObjectURL(nicBackPreview);
    };
  }, [nicBackPreview]);

  const selectedVehicle =
    vehicles.find((v) => v.id === preset.vehicleId) || vehicles[0];

  const resolvedPickupLocation =
    pickupChoice === otherLabel ? pickupCustom.trim() : pickupChoice;

  const estimatedTotal =
    preset.dailyRate === null ? null : preset.days * preset.dailyRate;
  const estimatedCurrency = preset.rateCurrency || t.calcCurrency;
  const idLabel = customerType === "foreign" ? "NIC / Passport" : "NIC";

  function validateStep2(): string | null {
    if (!customerName.trim()) {
      return "Please enter your full name.";
    }
    if (!nicNumber.trim()) {
      return `Please enter your ${idLabel} number.`;
    }
    if (!customerPhone.trim()) {
      return "Please enter your phone / WhatsApp number.";
    }
    if (!customerAddress.trim()) {
      return "Please enter your residential address.";
    }
    if (!nicFront || !nicBack) {
      return `Please upload both ${idLabel} Front and ${idLabel} Back photos (PNG or JPEG).`;
    }
    const frontErr = validateNicFile(nicFront);
    if (frontErr) return `${idLabel} Front: ${frontErr}`;
    const backErr = validateNicFile(nicBack);
    if (backErr) return `${idLabel} Back: ${backErr}`;

    const trimmedEmail = customerEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return "Please enter a valid email address or leave it blank.";
    }
    return null;
  }

  function handleContinueFromStep1() {
    prepareStepTransition();
    setError(null);
    setStep(1);
  }

  function handleContinueFromStep2() {
    const err = validateStep2();
    if (err) {
      setError(err);
      return;
    }
    prepareStepTransition();
    setError(null);
    setStep(2);
  }

  function handleStepJump(target: 0 | 1 | 2) {
    if (target === step) return;
    if (target < step) {
      prepareStepTransition();
      setError(null);
      setStep(target);
      return;
    }
    if (target === 1) {
      handleContinueFromStep1();
      return;
    }
    if (target === 2) {
      const err = validateStep2();
      if (err) {
        prepareStepTransition();
        setStep(1);
        setError(err);
        return;
      }
      prepareStepTransition();
      setError(null);
      setStep(2);
    }
  }

  async function handleSubmit() {
    const err = validateStep2();
    if (err) {
      setStep(1);
      setError(err);
      return;
    }
    if (!nicFront || !nicBack) return;

    setError(null);
    setSubmitting(true);

    try {
      let nicFrontUrl: string;
      let nicBackUrl: string;
      let expiresInHours = 168;

      const vehicleName = selectedVehicle?.name || "";
      const vehicleColor = selectedVehicle?.specs.color || "";
      const vehicleLine = vehicleColor ? `${vehicleName} (${vehicleColor})` : vehicleName;
      const effectivePickupDate = optionalPickupDate || preset.pickupDate;
      const estimatedTotalStr =
        estimatedTotal !== null
          ? `${estimatedCurrency} ${estimatedTotal.toLocaleString("en-US")}`
          : "";

      const cached = uploadedDocsRef.current;
      let reference: string;
      if (cached && cached.frontFile === nicFront && cached.backFile === nicBack) {
        nicFrontUrl = cached.nicFrontUrl;
        nicBackUrl = cached.nicBackUrl;
        expiresInHours = cached.expiresInHours;
        reference = cached.reference;
      } else {
        reference = `${t.referencePrefix.trim() || "GAT-RNT"}-${Date.now().toString(36).toUpperCase().slice(-6)}`;

        const commonMeta = {
          reference,
          service: "rent-a-car",
          customerType,
          vehicleId: selectedVehicle?.id || "",
          vehicleName: vehicleLine,
          customerName: customerName.trim(),
          nicNumber: nicNumber.trim(),
          phone: customerPhone.trim(),
          address: customerAddress.trim(),
          email: customerEmail.trim(),
          pickupDate: effectivePickupDate,
          returnDate: preset.returnDate,
          pickupTime: optionalPickupTime,
          pickupLocation: resolvedPickupLocation,
          specialNotes: specialNotes.trim(),
          estimatedTotal: estimatedTotalStr,
        };

        let payload: {
          nicFrontUrl?: string;
          nicBackUrl?: string;
          expiresInHours?: number;
          error?: string;
        } = {};
        let uploadStatus = 0;

        // Path A (Production): Direct-to-Supabase signed upload (0 file bytes sent through Vercel -> never hits 413)
        let directSucceeded = false;
        try {
          const [directFront, directBack] = await Promise.all([
            optimizeNicImageForUpload(nicFront, DIRECT_MAX_BYTES),
            optimizeNicImageForUpload(nicBack, DIRECT_MAX_BYTES),
          ]);

          const prepRes = await fetch("/api/rental-documents/prepare", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              frontExt: extForNicFile(directFront),
              backExt: extForNicFile(directBack),
            }),
          });

          if (prepRes.ok) {
            const prep = (await prepRes.json()) as {
              mode?: string;
              front?: { objectPath: string; uploadUrl: string; contentType: string };
              back?: { objectPath: string; uploadUrl: string; contentType: string };
            };

            if (prep.mode === "supabase-direct" && prep.front && prep.back) {
              const [putFront, putBack] = await Promise.all([
                fetch(prep.front.uploadUrl, {
                  method: "PUT",
                  headers: { "Content-Type": prep.front.contentType },
                  body: directFront,
                }),
                fetch(prep.back.uploadUrl, {
                  method: "PUT",
                  headers: { "Content-Type": prep.back.contentType },
                  body: directBack,
                }),
              ]);

              if (putFront.ok && putBack.ok) {
                const finRes = await fetch("/api/rental-documents", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...commonMeta,
                    nicFrontPath: prep.front.objectPath,
                    nicBackPath: prep.back.objectPath,
                  }),
                });
                uploadStatus = finRes.status;
                payload = (await finRes.json().catch(() => ({}))) as typeof payload;
                if (finRes.ok && payload.nicFrontUrl && payload.nicBackUrl) {
                  directSucceeded = true;
                }
              }
            }
          }
        } catch {
          // Fall through cleanly to compressed proxy upload below
        }

        // Path B (Local dev / fallback): Compress tightly (<= 650 KB each) and upload via multipart API
        if (!directSucceeded) {
          const [preparedFront, preparedBack] = await Promise.all([
            optimizeNicImageForUpload(nicFront, PROXY_TARGET_MAX_BYTES),
            optimizeNicImageForUpload(nicBack, PROXY_TARGET_MAX_BYTES),
          ]);

          const formData = new FormData();
          formData.append("nicFront", preparedFront);
          formData.append("nicBack", preparedBack);
          for (const [k, v] of Object.entries(commonMeta)) {
            formData.append(k, v);
          }

          const uploadRes = await fetch("/api/rental-documents", {
            method: "POST",
            body: formData,
          });
          uploadStatus = uploadRes.status;
          payload = (await uploadRes.json().catch(() => ({}))) as typeof payload;
        }

        if (!payload.nicFrontUrl || !payload.nicBackUrl) {
          if (uploadStatus === 413) {
            throw new Error(
              "The selected NIC photos are too large to upload. Please try smaller PNG or JPEG images."
            );
          }
          throw new Error(
            payload.error || "Could not upload NIC photos. Please check your files and try again."
          );
        }

        nicFrontUrl = payload.nicFrontUrl;
        nicBackUrl = payload.nicBackUrl;
        expiresInHours = payload.expiresInHours || 168;
        uploadedDocsRef.current = {
          frontFile: nicFront,
          backFile: nicBack,
          nicFrontUrl,
          nicBackUrl,
          expiresInHours,
          reference,
        };
      }

      const dateRangeLine =
        preset.pickupDate && preset.returnDate
          ? `${preset.pickupDate} -> ${preset.returnDate} (${preset.days} ${preset.days === 1 ? t.calcDayWord : t.calcDaysWord})`
          : "";

      const pickupDetailParts = [
        effectivePickupDate,
        optionalPickupTime ? `at ${optionalPickupTime}` : "",
      ].filter(Boolean);

      const whatsappMessage = [
        t.whatsappGreeting,
        `${t.msgRef}: ${reference}`,
        `Customer Type: ${customerTypeLabel(customerType)}`,
        vehicleLine ? `${t.msgVehicle}: ${vehicleLine}` : "",
        dateRangeLine ? `${t.msgDates}: ${dateRangeLine}` : "",
        estimatedTotalStr ? `${t.sumTotal}: ${estimatedTotalStr}` : "",
        "",
        `${t.msgName}: ${customerName.trim()}`,
        `${idLabel}: ${nicNumber.trim()}`,
        `${t.msgPhone}: ${customerPhone.trim()}`,
        `${t.msgAddress}: ${customerAddress.trim()}`,
        customerEmail.trim() ? `${t.msgEmail}: ${customerEmail.trim()}` : "",
        "",
        pickupDetailParts.length > 0 ? `Pickup Date: ${pickupDetailParts.join(" ")}` : "",
        resolvedPickupLocation ? `${t.msgPickup}: ${resolvedPickupLocation}` : "",
        specialNotes.trim() ? `Special Notes: ${specialNotes.trim()}` : "",
        "",
        `Download ${idLabel} Front:\n${nicFrontUrl}`,
        `Download ${idLabel} Back:\n${nicBackUrl}`,
      ]
        .filter((line, idx, arr) => {
          // Remove consecutive blank lines and leading/trailing blanks
          if (line !== "") return true;
          return idx > 0 && idx < arr.length - 1 && arr[idx - 1] !== "";
        })
        .join("\n");

      const waHref = buildWhatsAppUrl(whatsappFallback, whatsappMessage);

      prepareStepTransition();
      setResult({
        reference,
        whatsappMessage,
        waHref,
        vehicleName,
        pickupDate: effectivePickupDate,
        returnDate: preset.returnDate,
        pickupLocation: resolvedPickupLocation,
        expiresInHours,
      });

      // Immediately open WhatsApp in a new tab
      window.open(waHref, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong while preparing your WhatsApp reservation."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleStartFresh() {
    prepareStepTransition();
    setResult(null);
    setError(null);
    setStep(0);
    setCustomerName("");
    setNicNumber("");
    setCustomerPhone("");
    setCustomerAddress("");
    setNicFront(null);
    setNicBack(null);
    setCustomerEmail("");
    setOptionalPickupTime("");
    setPickupChoice("");
    setPickupCustom("");
    setSpecialNotes("");
    uploadedDocsRef.current = null;
  }

  const progress = Math.round(((step + 1) / TOTAL_STEPS) * 100);
  const stepTabs: { idx: 0 | 1 | 2; label: string }[] = [
    { idx: 0, label: "1. Vehicle & Price" },
    { idx: 1, label: "2. Details & NIC" },
    { idx: 2, label: "3. Pickup & Send" },
  ];

  /* =========================================================================
     SUCCESS VIEW (IN-PLACE, NO SCROLLING)
     ========================================================================= */
  if (result) {
    return (
      <div ref={cardRef} className={styles.unifiedCard}>
        <div className={styles.reservationGrid}>
          <div className={styles.resLeft}>
            <div className={styles.resStepAnim}>
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className={styles.resQuestion}>
                {t.successRefLabel} {result.reference}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                {t.successText} Both NIC Front and NIC Back photos are uploaded privately and
                included as secure links inside your WhatsApp message (valid for{" "}
                {formatExpiryHoursLabel(result.expiresInHours)}).
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={result.waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t.successButton}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    prepareStepTransition();
                    setResult(null);
                  }}
                  className={styles.secondaryBtn}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Edit Details
                </button>
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  New Booking
                </button>
              </div>
            </div>
          </div>

          <aside className={styles.resRight} aria-label={t.ariaSummary}>
            <img
              src={preset.cutoutMap[selectedVehicle?.id] || selectedVehicle?.image}
              alt={selectedVehicle?.name}
              className="mx-auto max-h-40 w-auto object-contain drop-shadow-md"
            />
            <ul className={styles.summaryList}>
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>{t.sumVehicle}</span>
                <span className={styles.summaryVal}>{result.vehicleName}</span>
              </li>
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>Rate Type</span>
                <span className={styles.summaryVal}>{customerTypeLabel(customerType)}</span>
              </li>
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>{t.sumCustomer}</span>
                <span className={styles.summaryVal}>{customerName.trim()}</span>
              </li>
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>{idLabel}</span>
                <span className={styles.summaryVal}>{nicNumber.trim()}</span>
              </li>
              {result.pickupDate && (
                <li className={styles.summaryRow}>
                  <span className={styles.summaryKey}>{t.sumDates}</span>
                  <span className={styles.summaryVal}>
                    {result.pickupDate}
                    {result.returnDate ? ` → ${result.returnDate}` : ""}
                  </span>
                </li>
              )}
              {result.pickupLocation && (
                <li className={styles.summaryRow}>
                  <span className={styles.summaryKey}>{t.sumPickup}</span>
                  <span className={styles.summaryVal}>{result.pickupLocation}</span>
                </li>
              )}
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>NIC Photos</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  Front & Back linked
                </span>
              </li>
            </ul>
          </aside>
        </div>
      </div>
    );
  }

  /* =========================================================================
     UNIFIED SINGLE-SECTION 3-STEP CARD
     ========================================================================= */
  return (
    <div ref={cardRef} className={styles.unifiedCard}>
      {/* Top Step Bar (always visible, zero page scroll between steps) */}
      <div className={styles.unifiedStepBar}>
        <div className={styles.unifiedStepPills} role="tablist" aria-label="Reservation steps">
          {stepTabs.map((tab) => {
            const active = tab.idx === step;
            const completed = tab.idx < step;
            return (
              <button
                key={tab.idx}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleStepJump(tab.idx)}
                className={`${styles.unifiedStepPill} ${
                  active
                    ? styles.unifiedStepPillActive
                    : completed
                      ? styles.unifiedStepPillDone
                      : ""
                }`}
              >
                {completed && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.unifiedProgressWrap}>
          <div
            className={styles.resTrack}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className={styles.resFill} style={{ width: `${progress}%` }} />
          </div>
          <span className={styles.resStepLabel}>
            {fillText(t.stepLabel, { step: step + 1, total: TOTAL_STEPS })}
          </span>
        </div>
      </div>

      {/* ===================================================================
          STEP 1 — VEHICLE & PRICE CALCULATOR (ORIGINAL LAYOUT PRESERVED)
          =================================================================== */}
      {step === 0 && (
        <div key="step-0" className={`${styles.calcGrid} ${styles.resStepAnim}`}>
          <div className={styles.calcLeft}>
            <div>
              <h3 className={styles.catalogueTitle}>{selectedVehicle?.name}</h3>
              <p className="mt-1 text-sm text-neutral-600">
                {[
                  selectedVehicle?.specs.color,
                  selectedVehicle?.specs.transmission,
                  selectedVehicle?.specs.fuelType,
                ]
                  .filter(Boolean)
                  .join(" / ")}
              </p>
            </div>

            <div className={styles.calcPhotoWrap}>
              <img
                key={selectedVehicle?.id}
                src={preset.cutoutMap[selectedVehicle?.id] || selectedVehicle?.image}
                alt={selectedVehicle?.name}
                className={styles.calcPhoto}
                loading="lazy"
              />
            </div>

            <div className="flex items-baseline justify-between border-t border-neutral-200 pt-4">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                {t.calcDailyRateLabel} ({customerTypeLabel(customerType)})
              </span>
              <span className="font-serif text-xl font-extrabold text-neutral-900">
                {preset.dailyRate === null ? (
                  t.noPriceLabel
                ) : (
                  <>
                    {estimatedCurrency} {preset.dailyRate.toLocaleString("en-US")}{" "}
                    <span className={styles.priceUnit}>{t.perDayLabel}</span>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className={styles.calcRight}>
            <div>
              <span className={styles.fieldLabel}>Customer Type *</span>
              <div className={styles.calcSelectorRow} role="radiogroup" aria-label="Customer type for pricing">
                {(
                  [
                    { value: "local", title: "Local", sub: "Sri Lankan resident" },
                    { value: "foreign", title: "Foreign", sub: "Tourist / visitor" },
                  ] as const
                ).map((opt) => {
                  const active = customerType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onCustomerTypeChange(opt.value)}
                      className={`${styles.calcVehicleOption} ${
                        active ? styles.calcVehicleOptionActive : ""
                      }`}
                    >
                      <span>
                        <strong className="block text-xs font-bold text-neutral-900">
                          {opt.title}
                        </strong>
                        <span className="block text-[11px] text-neutral-500">
                          {opt.sub}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className={styles.fieldLabel}>{t.calcSelectLabel}</span>
              <div className={styles.calcSelectorRow}>
                {vehicles.map((v) => {
                  const active = v.id === selectedVehicle?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVehicle(v.id)}
                      className={`${styles.calcVehicleOption} ${
                        active ? styles.calcVehicleOptionActive : ""
                      }`}
                    >
                      <span
                        className={styles.swatch}
                        style={{
                          backgroundColor: swatchFor(v.specs.color, v.specs.swatch),
                        }}
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="block text-xs font-bold text-neutral-900">
                          {v.shortName}
                        </strong>
                        <span className="block text-[11px] text-neutral-500">
                          {v.specs.color}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.calcDatesRow}>
              <div>
                <label htmlFor="calc-pickup" className={styles.fieldLabel}>
                  {t.calcPickupLabel}
                </label>
                <input
                  ref={pickupInputRef}
                  id="calc-pickup"
                  type="date"
                  value={preset.pickupDate}
                  min={todayIso()}
                  onChange={(e) => onPickupChange(e.target.value)}
                  className={styles.input}
                />
              </div>
              <div>
                <label htmlFor="calc-return" className={styles.fieldLabel}>
                  {t.calcReturnLabel}
                </label>
                <input
                  ref={returnInputRef}
                  id="calc-return"
                  type="date"
                  value={preset.returnDate}
                  min={preset.pickupDate || todayIso()}
                  onChange={(e) => onReturnChange(e.target.value)}
                  className={styles.input}
                />
              </div>
            </div>

            <div>
              <div className={styles.sliderHeader}>
                <label htmlFor="calc-days" className={styles.fieldLabel}>
                  {t.calcDurationLabel}
                </label>
                <span className={styles.sliderDays}>
                  {preset.days} {preset.days === 1 ? t.calcDayWord : t.calcDaysWord}
                </span>
              </div>
              <input
                ref={durationInputRef}
                id="calc-days"
                type="range"
                min={1}
                max={30}
                value={preset.days}
                onChange={(e) => onDaysChange(Number(e.target.value))}
                className={styles.rangeSlider}
              />
              <div className={styles.sliderTicks}>
                <span>{t.calcTick1}</span>
                <span>{t.calcTick2}</span>
                <span>{t.calcTick3}</span>
                <span>{t.calcTick4}</span>
              </div>
            </div>

            <div className={styles.totalBox}>
              <div className={styles.totalTop}>
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                  {t.calcTotalLabel}
                </span>
                <span className={styles.totalAmount}>
                  {preset.dailyRate === null
                    ? t.noPriceLabel
                    : `${estimatedCurrency} ${preset.animatedTotal.toLocaleString("en-US")}`}
                </span>
              </div>
              <p className={styles.totalNote}>
                {preset.dailyRate === null ? (
                  t.calcNoPriceNote
                ) : (
                  <>
                    {customerTypeLabel(customerType)} rate: {estimatedCurrency}{" "}
                    {preset.dailyRate.toLocaleString("en-US")} × {preset.days}{" "}
                    {preset.days === 1 ? t.calcDayWord : t.calcDaysWord}. {t.calcNote}
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={handleContinueFromStep1}
              className={`${styles.primaryBtn} w-full`}
            >
              {t.calcContinueLabel}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================
          STEP 2 & STEP 3 — FORM + LIVE SUMMARY (IN-PLACE, ZERO SCROLLING)
          =================================================================== */}
      {step > 0 && (
        <div className={styles.reservationGrid}>
          <div className={styles.resLeft}>
            <div key={`step-${step}`} className={styles.resStepAnim}>
              {step === 1 && (
                <>
                  <h3 className={styles.resQuestion}>{t.step0Title}</h3>
                  <p className="mt-1.5 text-sm text-neutral-600">
                    Enter your driver details and upload your NIC photos (PNG or JPEG).
                  </p>

                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="res-name" className={styles.fieldLabel}>
                        Name *
                      </label>
                      <input
                        id="res-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t.namePlaceholder}
                        className={styles.input}
                      />
                    </div>

                    <div>
                      <label htmlFor="res-nic" className={styles.fieldLabel}>
                        {idLabel} *
                      </label>
                      <input
                        id="res-nic"
                        type="text"
                        required
                        value={nicNumber}
                        onChange={(e) => {
                          setNicNumber(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={
                          customerType === "foreign"
                            ? "Passport or National ID number"
                            : "National Identity Card number"
                        }
                        className={styles.input}
                      />
                    </div>

                    <div>
                      <label htmlFor="res-phone" className={styles.fieldLabel}>
                        Phone No *
                      </label>
                      <input
                        id="res-phone"
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t.phonePlaceholder}
                        className={styles.input}
                      />
                    </div>

                    <div>
                      <label htmlFor="res-email" className={styles.fieldLabel}>
                        Email (Optional)
                      </label>
                      <input
                        id="res-email"
                        type="email"
                        value={customerEmail}
                        onChange={(e) => {
                          setCustomerEmail(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t.emailPlaceholder}
                        className={styles.input}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="res-address" className={styles.fieldLabel}>
                        Address *
                      </label>
                      <input
                        id="res-address"
                        type="text"
                        required
                        value={customerAddress}
                        onChange={(e) => {
                          setCustomerAddress(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t.addressPlaceholder}
                        className={styles.input}
                      />
                    </div>

                    <UploadField
                      id="res-nic-front"
                      label={`${idLabel} Front (PNG/JPEG) *`}
                      hint="PNG or JPEG (auto-optimized)"
                      tapLabel={t.uploadTapLabel}
                      removeLabel={t.uploadRemoveLabel}
                      file={nicFront}
                      onSelect={(file) => {
                        setNicFront(file);
                        uploadedDocsRef.current = null;
                        setError(null);
                      }}
                      onRemove={() => {
                        setNicFront(null);
                        uploadedDocsRef.current = null;
                      }}
                      onInvalid={(msg) => setError(`${idLabel} Front: ${msg}`)}
                    />

                    <UploadField
                      id="res-nic-back"
                      label={`${idLabel} Back (PNG/JPEG) *`}
                      hint="PNG or JPEG (auto-optimized)"
                      tapLabel={t.uploadTapLabel}
                      removeLabel={t.uploadRemoveLabel}
                      file={nicBack}
                      onSelect={(file) => {
                        setNicBack(file);
                        uploadedDocsRef.current = null;
                        setError(null);
                      }}
                      onRemove={() => {
                        setNicBack(null);
                        uploadedDocsRef.current = null;
                      }}
                      onInvalid={(msg) => setError(`${idLabel} Back: ${msg}`)}
                    />
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <h3 className={styles.resQuestion}>Pickup &amp; Special Notes</h3>
                  <p className="mt-1.5 text-sm text-neutral-600">
                    All fields below are optional. Confirm to send your booking and NIC photos via
                    WhatsApp.
                  </p>

                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="res-pdate" className={styles.fieldLabel}>
                          Pickup Date (Optional)
                        </label>
                        {optionalPickupDate && (
                          <button
                            type="button"
                            onClick={() => setOptionalPickupDate("")}
                            className="mb-1 text-[11px] font-semibold text-neutral-500 underline hover:text-neutral-800"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <input
                        id="res-pdate"
                        type="date"
                        value={optionalPickupDate}
                        min={todayIso()}
                        onChange={(e) => setOptionalPickupDate(e.target.value)}
                        className={styles.input}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="res-ptime" className={styles.fieldLabel}>
                          Pickup Time (Optional)
                        </label>
                        {optionalPickupTime && (
                          <button
                            type="button"
                            onClick={() => setOptionalPickupTime("")}
                            className="mb-1 text-[11px] font-semibold text-neutral-500 underline hover:text-neutral-800"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <input
                        id="res-ptime"
                        type="time"
                        value={optionalPickupTime}
                        onChange={(e) => setOptionalPickupTime(e.target.value)}
                        className={styles.input}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <span className={styles.fieldLabel}>Pickup Location (Optional)</span>
                    <div className={styles.chipRow}>
                      {[...pickupHubs, otherLabel].map((hub) => {
                        const active = pickupChoice === hub;
                        return (
                          <button
                            key={hub}
                            type="button"
                            onClick={() => setPickupChoice(active ? "" : hub)}
                            className={`${styles.choiceChip} ${
                              active ? styles.choiceChipActive : ""
                            }`}
                          >
                            {hub}
                          </button>
                        );
                      })}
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
                    <label htmlFor="res-notes" className={styles.fieldLabel}>
                      Special Notes (Optional)
                    </label>
                    <textarea
                      id="res-notes"
                      rows={3}
                      value={specialNotes}
                      onChange={(e) => setSpecialNotes(e.target.value)}
                      placeholder={t.notesPlaceholder}
                      className={styles.input}
                    />
                  </div>

                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-950">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <span>
                      Your NIC Front &amp; Back photos will be uploaded privately and sent as
                      secure time-limited viewing links directly inside your WhatsApp message.
                    </span>
                  </div>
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

            <div className={styles.resControls}>
              <button
                type="button"
                onClick={() => {
                  prepareStepTransition();
                  setError(null);
                  setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0));
                }}
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                {t.backLabel}
              </button>

              {step === 1 ? (
                <button
                  type="button"
                  onClick={handleContinueFromStep2}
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
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-whatsapp px-7 text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading NIC &amp; Opening WhatsApp...
                    </>
                  ) : (
                    <>
                      <MessageCircle className="h-4 w-4" />
                      Send via WhatsApp
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right: Live vehicle & reservation summary */}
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

            <div className="flex items-center justify-center py-1">
              <img
                src={preset.cutoutMap[selectedVehicle?.id] || selectedVehicle?.image}
                alt={selectedVehicle?.name}
                className="max-h-36 w-auto object-contain drop-shadow-md"
              />
            </div>

            <ul className={styles.summaryList}>
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>Rate Type</span>
                <span className={styles.summaryVal}>{customerTypeLabel(customerType)}</span>
              </li>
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
                  {preset.pickupDate || t.sumNotSet} → {preset.returnDate || t.sumNotSet}
                </span>
              </li>
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>{t.sumDuration}</span>
                <span className={styles.summaryVal}>
                  {preset.days} {preset.days === 1 ? t.calcDayWord : t.calcDaysWord}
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
              {customerName.trim() && (
                <li className={styles.summaryRow}>
                  <span className={styles.summaryKey}>{t.sumCustomer}</span>
                  <span className={styles.summaryVal}>{customerName.trim()}</span>
                </li>
              )}
              {nicNumber.trim() && (
                <li className={styles.summaryRow}>
                  <span className={styles.summaryKey}>{idLabel}</span>
                  <span className={styles.summaryVal}>{nicNumber.trim()}</span>
                </li>
              )}
              {resolvedPickupLocation && (
                <li className={styles.summaryRow}>
                  <span className={styles.summaryKey}>{t.sumPickup}</span>
                  <span className={styles.summaryVal}>{resolvedPickupLocation}</span>
                </li>
              )}
              <li className={styles.summaryRow}>
                <span className={styles.summaryKey}>NIC Photos</span>
                <span className={styles.summaryVal}>
                  {nicFront && nicBack ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                      2 / 2 attached
                    </span>
                  ) : (
                    <span className="text-neutral-500">
                      {(nicFront ? 1 : 0) + (nicBack ? 1 : 0)} / 2 required
                    </span>
                  )}
                </span>
              </li>
            </ul>

            {(nicFrontPreview || nicBackPreview) && (
              <div className="grid grid-cols-2 gap-2">
                {nicFrontPreview && (
                  <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white p-1.5 text-center">
                    <img
                      src={nicFrontPreview}
                      alt="NIC Front preview"
                      className="h-14 w-full rounded-lg object-cover"
                    />
                    <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                      NIC Front
                    </span>
                  </div>
                )}
                {nicBackPreview && (
                  <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white p-1.5 text-center">
                    <img
                      src={nicBackPreview}
                      alt="NIC Back preview"
                      className="h-14 w-full rounded-lg object-cover"
                    />
                    <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                      NIC Back
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="mt-auto flex items-start gap-2 rounded-xl bg-[#f0ebe2] p-3 text-[11.5px] leading-relaxed text-neutral-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4b5642]" />
              <span>{t.sumDisclaimer}</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
