"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
} from "lucide-react";
import type { ServiceContent, Vehicle } from "@/types/cms";
import { buildWhatsAppUrl } from "@/lib/utils";
import {
  buildFormattedInquiryMessage,
  buildStepRegistry,
  clearServiceBranchAnswers,
  getFlowStepIds,
  getServiceDisplayLabel,
  type ContactMethod,
  type InquiryAnswers,
  type IllustrationKey,
  type ServiceIntent,
  type StepId,
} from "./inquiryConfig";
import { InquiryIllustration } from "./InquiryIllustration";
import styles from "./GuidedInquiry.module.css";

const METHOD_ICONS: Record<ContactMethod, typeof MessageCircle> = {
  WhatsApp: MessageCircle,
  "Phone call": Phone,
  Email: Mail,
};

function isEmailValid(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function GuidedInquiry({
  vehicles,
  services = [],
  whatsappNumber = "+393934991100",
  headingAs = "h1",
}: {
  vehicles: Vehicle[];
  services?: ServiceContent[];
  whatsappNumber?: string;
  headingAs?: "h1" | "h2";
}) {
  const HeadingTag = headingAs;

  const [answers, setAnswers] = useState<InquiryAnswers>({});
  const registry = useMemo(
    () => buildStepRegistry(vehicles, services, answers.service),
    [vehicles, services, answers.service]
  );
  const [stepId, setStepId] = useState<StepId>("service");
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [returnToReview, setReturnToReview] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstMount = useRef(true);
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, []);

  function cancelAutoAdvance() {
    if (autoAdvanceTimer.current) {
      clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = null;
    }
  }

  function scheduleAutoAdvance(nextService?: ServiceIntent) {
    cancelAutoAdvance();
    autoAdvanceTimer.current = setTimeout(() => {
      autoAdvanceTimer.current = null;
      const activeIds = getFlowStepIds(nextService ?? answers.service, vehicles);
      if (returnToReview && stepId !== "service") {
        setReturnToReview(false);
        goToStep("review", "forward");
        return;
      }
      const idx = activeIds.indexOf(stepId);
      if (idx >= 0 && idx < activeIds.length - 1) {
        goToStep(activeIds[idx + 1], "forward");
      }
    }, 180);
  }

  const stepIds = useMemo(
    () => getFlowStepIds(answers.service, vehicles),
    [answers.service, vehicles]
  );
  const currentIndex = Math.max(0, stepIds.indexOf(stepId));
  const currentStep = registry[stepId];

  // Match the expected Step 1 of 6 on initial landing, then reflect the active flow length accurately
  const displayTotalSteps = answers.service
    ? Math.max(1, stepIds.length - 1)
    : 6;
  const isReview = stepId === "review";
  const displayStepNumber = isReview
    ? displayTotalSteps
    : Math.min(currentIndex + 1, displayTotalSteps);
  const progressPercent = submitted
    ? 100
    : isReview
      ? 100
      : Math.round((displayStepNumber / displayTotalSteps) * 100);

  const activeIllustration: IllustrationKey = submitted
    ? "success"
    : currentStep.illustration(answers);

  // Move focus cleanly to question heading when changing steps (skip on initial mount)
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
  }, [stepId, submitted]);

  function updateAnswer<K extends keyof InquiryAnswers>(
    key: K,
    value: InquiryAnswers[K]
  ) {
    setStepError(null);
    setSubmitError(null);
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }

  function validateStep(id: StepId): string | null {
    const step = registry[id];
    if (step.kind === "review" || step.kind === "notes") return null;

    if (step.kind === "choice") {
      if (!step.answerKey || !answers[step.answerKey]) {
        return "Please select an option to continue.";
      }
      return null;
    }

    if (step.kind === "date-choice") {
      const mode = step.answerKey ? answers[step.answerKey] : undefined;
      if (!mode) return "Please choose a preferred timeframe.";
      if (mode === step.customTriggerValue && step.customAnswerKey && !answers[step.customAnswerKey]) {
        return "Please pick a date or select Flexible dates.";
      }
      return null;
    }

    if (step.kind === "date-only") {
      if (answers.eventDateMode === "Not sure yet") return null;
      if (!answers.eventExactDate) {
        return "Please select your event date or choose Not sure yet.";
      }
      return null;
    }

    if (step.kind === "location-choice") {
      const loc = step.answerKey ? answers[step.answerKey] : undefined;
      if (!loc) return "Please choose a location to continue.";
      if (
        loc === step.customTriggerValue &&
        step.customAnswerKey &&
        !String(answers[step.customAnswerKey] || "").trim()
      ) {
        return "Please tell us the location.";
      }
      return null;
    }

    if (step.kind === "topic-choice") {
      if (!answers.generalTopic) return "Please choose a topic to continue.";
      return null;
    }

    if (step.kind === "text") {
      if (!answers.customerName?.trim()) {
        return "Please tell us your name so we can personalize your reply.";
      }
      return null;
    }

    if (step.kind === "contact") {
      if (!answers.contactMethod) {
        return "Please select how you'd prefer us to reach you.";
      }
      if (answers.contactMethod === "Email") {
        if (!answers.contactEmail?.trim()) {
          return "Please enter your email address.";
        }
        if (!isEmailValid(answers.contactEmail)) {
          return "Please enter a valid email address.";
        }
      } else if (!answers.contactPhone?.trim()) {
        return `Please enter your ${answers.contactMethod === "WhatsApp" ? "WhatsApp" : "phone"} number.`;
      }
      return null;
    }

    return null;
  }

  function canProceed(): boolean {
    return validateStep(stepId) === null;
  }

  function goToStep(nextId: StepId, dir: "forward" | "backward") {
    cancelAutoAdvance();
    setStepError(null);
    setSubmitError(null);
    setDirection(dir);
    setStepId(nextId);
  }

  function handleContinue() {
    const error = validateStep(stepId);
    if (error) {
      setStepError(error);
      return;
    }

    const activeIds = getFlowStepIds(answers.service, vehicles);
    if (returnToReview && stepId !== "service") {
      setReturnToReview(false);
      goToStep("review", "forward");
      return;
    }

    const idx = activeIds.indexOf(stepId);
    if (idx >= 0 && idx < activeIds.length - 1) {
      goToStep(activeIds[idx + 1], "forward");
    }
  }

  function handleSkipNotes() {
    setAnswers((prev) => ({ ...prev, notes: "" }));
    setReturnToReview(false);
    goToStep("review", "forward");
  }

  function handleBack() {
    if (returnToReview) {
      setReturnToReview(false);
      goToStep("review", "backward");
      return;
    }
    if (currentIndex > 0) {
      goToStep(stepIds[currentIndex - 1], "backward");
    }
  }

  function handleEditFromReview(targetId: StepId) {
    setReturnToReview(targetId !== "service");
    goToStep(targetId, "backward");
  }

  function handleServiceSelect(value: ServiceIntent) {
    setStepError(null);
    setSubmitError(null);
    setReturnToReview(false);
    setAnswers((prev) => clearServiceBranchAnswers(prev, value));
    scheduleAutoAdvance(value);
  }

  function handleChoiceSelect(stepKey: keyof InquiryAnswers, value: string) {
    setStepError(null);
    setSubmitError(null);
    setAnswers((prev) => {
      const next: InquiryAnswers = { ...prev, [stepKey]: value };
      // Clear dependent custom inputs when switching away from their trigger option
      if (stepKey === "tourismDateMode" && value !== "Choose a date") {
        next.tourismExactDate = "";
      }
      if (stepKey === "rentalDateMode" && value !== "Choose a date") {
        next.rentalExactDate = "";
      }
      if (stepKey === "customDateMode" && value !== "Choose a date") {
        next.customExactDate = "";
      }
      if (stepKey === "rentalPickup" && value !== "Another location") {
        next.rentalPickupOther = "";
      }
      if (stepKey === "eventLocation" && value !== "Another location") {
        next.eventLocationOther = "";
      }
      if (stepKey === "customLocation" && value !== "Another location") {
        next.customLocationOther = "";
      }
      if (stepKey === "generalTopic" && value !== "Something else") {
        next.generalDetails = "";
      }
      return next;
    });

    const needsFollowupInput =
      (stepKey === "tourismDateMode" && value === "Choose a date") ||
      (stepKey === "rentalDateMode" && value === "Choose a date") ||
      (stepKey === "customDateMode" && value === "Choose a date") ||
      (stepKey === "rentalPickup" && value === "Another location") ||
      (stepKey === "eventLocation" && value === "Another location") ||
      (stepKey === "customLocation" && value === "Another location") ||
      (stepKey === "generalTopic" && value === "Something else");

    if (!needsFollowupInput) {
      scheduleAutoAdvance();
    } else {
      cancelAutoAdvance();
    }
  }

  async function handleSubmit() {
    setSubmitError(null);
    const name = (answers.customerName || "").trim();
    const method = answers.contactMethod;
    const phone =
      method === "WhatsApp" || method === "Phone call"
        ? (answers.contactPhone || "").trim()
        : "";
    const email =
      method === "Email" ? (answers.contactEmail || "").trim() : "";

    if (!name || (!phone && !email)) {
      setSubmitError("Please make sure your name and contact detail are filled in.");
      return;
    }

    const selectedServiceObj = services.find((s) => s.slug === answers.service);
    const serviceLabel = getServiceDisplayLabel(answers.service, services);
    const targetWhatsapp = selectedServiceObj?.whatsappNumber || whatsappNumber;
    const subject = answers.service
      ? `Guided Inquiry — ${serviceLabel}`
      : "General Inquiry";
    const message = buildFormattedInquiryMessage(answers, registry, vehicles);
    const fullMessage = [
      `Hello GA Tours,`,
      ``,
      `*${subject}*`,
      `Name: ${name}`,
      phone ? `Phone / WhatsApp: ${phone}` : "",
      email ? `Email: ${email}` : "",
      method ? `Preferred contact: ${method}` : "",
      ``,
      message,
    ]
      .filter((line) => line !== "")
      .join("\n");

    setSubmitting(true);
    try {
      setWhatsappUrl(buildWhatsAppUrl(targetWhatsapp, fullMessage));
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setAnswers({});
    setStepId("service");
    setDirection("forward");
    setReturnToReview(false);
    setStepError(null);
    setSubmitError(null);
    setWhatsappUrl(null);
    setSubmitted(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !isReview && !submitted) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "TEXTAREA") return;
      if (tag === "BUTTON") return;
      e.preventDefault();
      handleContinue();
    }
  }

  function handleRadioGroupKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "ArrowRight" && e.key !== "ArrowLeft") {
      return;
    }
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="radio"]')
    );
    const activeIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (activeIdx === -1 || buttons.length === 0) return;
    e.preventDefault();
    const delta = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (activeIdx + delta + buttons.length) % buttons.length;
    buttons[nextIdx].focus();
    buttons[nextIdx].click();
  }

  // Review rows based on active flow
  const reviewRows = useMemo(() => {
    return stepIds
      .filter((id): id is Exclude<StepId, "review"> => id !== "review")
      .map((id) => {
        const cfg = registry[id];
        const value = cfg.getSummaryValue?.(answers);
        if (!value && id === "customer-notes") return null;
        return {
          id,
          label: cfg.reviewLabel || cfg.question,
          value: value || "Not specified",
        };
      })
      .filter(
        (row): row is { id: Exclude<StepId, "review">; label: string; value: string } =>
          row !== null
      );
  }, [answers, registry, stepIds]);

  const isAutoAdvanceStep =
    !isReview &&
    (currentStep.kind === "choice" ||
      ((currentStep.kind === "date-choice" ||
        currentStep.kind === "location-choice" ||
        currentStep.kind === "topic-choice") &&
        currentStep.answerKey &&
        answers[currentStep.answerKey] !== currentStep.customTriggerValue));

  return (
    <section className={styles.pageWrap} aria-label="Guided Inquiry">
      <div className={styles.headerBlock}>
        <p className={styles.eyebrow}>Contact Us</p>
        <HeadingTag className={styles.pageTitle}>Let&apos;s plan something together.</HeadingTag>
        <p className={styles.pageCaption}>
          Tell us what you need, and we&apos;ll take it from there.
        </p>
      </div>

      <div className={styles.card} onKeyDown={handleKeyDown}>
        {/* Mobile compact illustration */}
        <div className={styles.mobileIllustration}>
          <InquiryIllustration activeKey={activeIllustration} compact />
        </div>

        {/* Left interactive conversation column */}
        <div className={styles.leftPane}>
          {!submitted && (
            <div className={styles.progressWrap} aria-label="Inquiry progress">
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
              >
                <div
                  className={styles.progressFill}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className={styles.progressText}>
                {isReview
                  ? "Ready to send"
                  : `Step ${displayStepNumber} of ${displayTotalSteps}`}
              </span>
            </div>
          )}

          {submitted ? (
            <div className={styles.successWrap} role="status" aria-live="polite">
              <div className={styles.successBadge} aria-hidden="true">
                <Check size={24} strokeWidth={2.2} />
              </div>
              <h2
                ref={headingRef}
                tabIndex={-1}
                className={styles.successTitle}
              >
                Your journey starts here.
              </h2>
              <p className={styles.successCopy}>
                Your inquiry message is ready. Open WhatsApp below to send it directly to our team.
              </p>
              {answers.contactMethod && (
                <p className={styles.successNote}>
                  Preferred reply via <strong>{answers.contactMethod}</strong> (
                  {answers.contactMethod === "Email"
                    ? answers.contactEmail
                    : answers.contactPhone}
                  ).
                </p>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-whatsapp px-6 text-sm font-semibold text-white transition hover:brightness-105"
                >
                  <MessageCircle size={16} />
                  Continue on WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={handleReset}
                className={`${styles.skipButton} mt-6 inline-flex items-center gap-2`}
              >
                <RotateCcw size={14} />
                Start another inquiry
              </button>
            </div>
          ) : (
            <>
              <div
                key={stepId}
                className={`${styles.stepBody} ${
                  direction === "forward"
                    ? styles.stepEnterForward
                    : styles.stepEnterBackward
                }`}
              >
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  id={`inquiry-heading-${stepId}`}
                  className={styles.questionTitle}
                >
                  {currentStep.question}
                </h2>
                {currentStep.helper && (
                  <p className={styles.questionHelper}>{currentStep.helper}</p>
                )}

                {/* Radio choice lists */}
                {(currentStep.kind === "choice" ||
                  currentStep.kind === "date-choice" ||
                  currentStep.kind === "location-choice" ||
                  currentStep.kind === "topic-choice") &&
                  currentStep.options &&
                  currentStep.answerKey && (
                    <div
                      className={styles.optionsGroup}
                      role="radiogroup"
                      aria-labelledby={`inquiry-heading-${stepId}`}
                      onKeyDown={handleRadioGroupKeyDown}
                    >
                      {currentStep.options.map((opt, idx) => {
                        const selected =
                          answers[currentStep.answerKey!] === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            style={{ "--opt-i": idx } as React.CSSProperties}
                            className={`${styles.optionButton} ${
                              selected ? styles.optionSelected : ""
                            }`}
                            onClick={() => {
                              if (stepId === "service") {
                                handleServiceSelect(opt.value as ServiceIntent);
                              } else {
                                handleChoiceSelect(
                                  currentStep.answerKey!,
                                  opt.value
                                );
                              }
                            }}
                          >
                            <span className={styles.radioDot} aria-hidden="true" />
                            <span className={styles.optionCopy}>
                              <span className={styles.optionLabel}>
                                {opt.label}
                              </span>
                              {opt.hint && (
                                <span className={styles.optionHint}>
                                  {opt.hint}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                {/* Conditional date picker */}
                {currentStep.kind === "date-choice" &&
                  currentStep.answerKey &&
                  currentStep.customAnswerKey &&
                  answers[currentStep.answerKey] ===
                    currentStep.customTriggerValue && (
                    <div className={styles.fieldBlock}>
                      <label
                        htmlFor={`date-${stepId}`}
                        className={styles.fieldLabel}
                      >
                        Preferred date
                      </label>
                      <input
                        id={`date-${stepId}`}
                        type="date"
                        className={styles.textInput}
                        value={String(answers[currentStep.customAnswerKey] || "")}
                        min={new Date().toISOString().split("T")[0]}
                        onChange={(e) =>
                          updateAnswer(
                            currentStep.customAnswerKey!,
                            e.target.value
                          )
                        }
                      />
                    </div>
                  )}

                {/* Event date picker + Not sure yet option */}
                {currentStep.kind === "date-only" && (
                  <>
                    <div className={styles.fieldBlock}>
                      <label htmlFor="event-date-input" className={styles.fieldLabel}>
                        Event date
                      </label>
                      <input
                        id="event-date-input"
                        type="date"
                        className={styles.textInput}
                        value={answers.eventExactDate || ""}
                        min={new Date().toISOString().split("T")[0]}
                        onChange={(e) => {
                          setStepError(null);
                          setAnswers((prev) => ({
                            ...prev,
                            eventDateMode: e.target.value ? "Exact date" : undefined,
                            eventExactDate: e.target.value,
                          }));
                        }}
                      />
                    </div>
                    <div className={styles.optionsGroup} role="radiogroup" aria-label="Flexible event date option">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={answers.eventDateMode === "Not sure yet"}
                        className={`${styles.optionButton} ${
                          answers.eventDateMode === "Not sure yet"
                            ? styles.optionSelected
                            : ""
                        }`}
                        onClick={() => {
                          setStepError(null);
                          setAnswers((prev) => ({
                            ...prev,
                            eventDateMode: "Not sure yet",
                            eventExactDate: "",
                          }));
                          scheduleAutoAdvance();
                        }}
                      >
                        <span className={styles.radioDot} aria-hidden="true" />
                        <span className={styles.optionCopy}>
                          <span className={styles.optionLabel}>Not sure yet</span>
                          <span className={styles.optionHint}>
                            We can check general availability first
                          </span>
                        </span>
                      </button>
                    </div>
                  </>
                )}

                {/* Conditional location or general detail input */}
                {(currentStep.kind === "location-choice" ||
                  currentStep.kind === "topic-choice") &&
                  currentStep.answerKey &&
                  currentStep.customAnswerKey &&
                  answers[currentStep.answerKey] ===
                    currentStep.customTriggerValue && (
                    <div className={styles.fieldBlock}>
                      <label
                        htmlFor={`custom-${stepId}`}
                        className={styles.fieldLabel}
                      >
                        {currentStep.kind === "location-choice"
                          ? "Enter location"
                          : "Tell us a bit more"}
                      </label>
                      <input
                        id={`custom-${stepId}`}
                        type="text"
                        className={styles.textInput}
                        placeholder={currentStep.customPlaceholder}
                        value={String(answers[currentStep.customAnswerKey] || "")}
                        onChange={(e) =>
                          updateAnswer(
                            currentStep.customAnswerKey!,
                            e.target.value
                          )
                        }
                      />
                    </div>
                  )}

                {/* Full name input */}
                {currentStep.kind === "text" && currentStep.answerKey && (
                  <div className={styles.fieldBlock}>
                    <label htmlFor="customer-name-input" className={styles.fieldLabel}>
                      Full name
                    </label>
                    <input
                      id="customer-name-input"
                      type="text"
                      autoComplete="name"
                      className={styles.textInput}
                      placeholder={currentStep.placeholder}
                      value={String(answers[currentStep.answerKey] || "")}
                      onChange={(e) =>
                        updateAnswer(currentStep.answerKey!, e.target.value)
                      }
                    />
                  </div>
                )}

                {/* Contact preference & single conditional input */}
                {currentStep.kind === "contact" && (
                  <>
                    <div
                      className={styles.methodRow}
                      role="radiogroup"
                      aria-labelledby={`inquiry-heading-${stepId}`}
                      onKeyDown={handleRadioGroupKeyDown}
                    >
                      {(["WhatsApp", "Phone call", "Email"] as ContactMethod[]).map(
                        (method) => {
                          const Icon = METHOD_ICONS[method];
                          const selected = answers.contactMethod === method;
                          return (
                            <button
                              key={method}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              className={`${styles.methodButton} ${
                                selected ? styles.methodSelected : ""
                              }`}
                              onClick={() => updateAnswer("contactMethod", method)}
                            >
                              <Icon size={16} aria-hidden="true" />
                              <span>{method}</span>
                            </button>
                          );
                        }
                      )}
                    </div>

                    {answers.contactMethod === "Email" && (
                      <div className={styles.fieldBlock}>
                        <label
                          htmlFor="contact-email-input"
                          className={styles.fieldLabel}
                        >
                          Email address
                        </label>
                        <input
                          id="contact-email-input"
                          type="email"
                          autoComplete="email"
                          className={styles.textInput}
                          placeholder="you@example.com"
                          value={answers.contactEmail || ""}
                          onChange={(e) =>
                            updateAnswer("contactEmail", e.target.value)
                          }
                        />
                      </div>
                    )}

                    {(answers.contactMethod === "WhatsApp" ||
                      answers.contactMethod === "Phone call") && (
                      <div className={styles.fieldBlock}>
                        <label
                          htmlFor="contact-phone-input"
                          className={styles.fieldLabel}
                        >
                          {answers.contactMethod === "WhatsApp"
                            ? "WhatsApp number"
                            : "Phone number"}
                        </label>
                        <input
                          id="contact-phone-input"
                          type="tel"
                          autoComplete="tel"
                          className={styles.textInput}
                          placeholder="+94 7X XXX XXXX"
                          value={answers.contactPhone || ""}
                          onChange={(e) =>
                            updateAnswer("contactPhone", e.target.value)
                          }
                        />
                      </div>
                    )}
                  </>
                )}

                {/* Optional short note */}
                {currentStep.kind === "notes" && (
                  <div className={styles.fieldBlock}>
                    <label htmlFor="customer-notes-input" className={styles.fieldLabel}>
                      Short note (optional)
                    </label>
                    <textarea
                      id="customer-notes-input"
                      rows={3}
                      className={`${styles.textInput} ${styles.textareaInput}`}
                      placeholder={currentStep.placeholder}
                      value={answers.notes || ""}
                      onChange={(e) => updateAnswer("notes", e.target.value)}
                    />
                  </div>
                )}

                {/* Compact summary review */}
                {currentStep.kind === "review" && (
                  <div className={styles.reviewList}>
                    {reviewRows.map((row) => (
                      <div key={row.id} className={styles.reviewRow}>
                        <div className={styles.reviewContent}>
                          <p className={styles.reviewLabel}>{row.label}</p>
                          <p className={styles.reviewValue}>{row.value}</p>
                        </div>
                        <button
                          type="button"
                          className={styles.editButton}
                          onClick={() => handleEditFromReview(row.id)}
                          aria-label={`Edit ${row.label}`}
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {(stepError || submitError) && (
                  <div className={styles.errorMsg} role="alert">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span>{stepError || submitError}</span>
                  </div>
                )}
              </div>

              {/* Navigation controls */}
              <div className={styles.controls}>
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={currentIndex === 0 && !returnToReview}
                  className={styles.backButton}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  <span>Back</span>
                </button>

                <div className={styles.controlsRight}>
                  {currentStep.kind === "notes" && (
                    <button
                      type="button"
                      onClick={handleSkipNotes}
                      className={styles.skipButton}
                    >
                      Skip
                    </button>
                  )}

                  {isReview ? (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={submitting}
                      className={styles.continueButton}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <span>Send My Inquiry</span>
                          <ArrowRight size={16} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  ) : !isAutoAdvanceStep ? (
                    <button
                      type="button"
                      onClick={handleContinue}
                      disabled={!canProceed()}
                      className={styles.continueButton}
                    >
                      <span>{returnToReview ? "Save & Review" : "Continue"}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right dynamic 3D illustration column */}
        <div className={styles.rightPane}>
          <InquiryIllustration activeKey={activeIllustration} />
        </div>
      </div>
    </section>
  );
}
