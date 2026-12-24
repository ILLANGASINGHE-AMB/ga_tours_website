"use client";

import { useState } from "react";
import { Star, CheckCircle2, AlertCircle } from "lucide-react";
import type { ServiceSlug } from "@/types/cms";

export function FeedbackForm() {
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [service, setService] = useState<ServiceSlug>("rent-a-car");
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setSuccess(null);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          email,
          location,
          service,
          rating,
          message,
          consentGiven,
          website,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Unable to submit feedback.");
      setSuccess(
        data.message || "Thank you! Your review has been queued for moderation."
      );
      setCustomerName("");
      setEmail("");
      setLocation("");
      setMessage("");
      setConsentGiven(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      data-no-reveal
      className="rounded-3xl border border-border-soft bg-white p-6 shadow-sm sm:p-8 [overflow-anchor:none]"
    >
      <h3 className="font-serif text-2xl font-semibold text-ink">
        Share Your Experience
      </h3>
      <p className="mt-1 text-sm text-ink-muted">
        All submissions are reviewed by our team before publishing.
      </p>

      {success && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p>{success}</p>
        </div>
      )}
      {error && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{error}</p>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {/* Invisible honeypot field to filter automated bots */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="feedback-website">Website</label>
          <input
            id="feedback-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Your Name *
          </label>
          <input
            required
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Amaya Fernando"
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-base sm:text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Email *
          </label>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. you@example.com"
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-base sm:text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            City / Country
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Colombo / UK"
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-base sm:text-sm outline-none focus:border-forest focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Service Used
          </label>
          <select
            value={service}
            onChange={(e) => setService(e.target.value as ServiceSlug)}
            className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-base sm:text-sm outline-none focus:border-forest focus:bg-white"
          >
            <option value="rent-a-car">Rent a Car</option>
            <option value="tourism">Tourism Transport</option>
            <option value="wedding-and-events">Wedding & Events</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Rating
          </label>
          <div className="flex items-center gap-1.5 py-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 transition hover:scale-110"
                aria-label={`Rate ${star} stars`}
              >
                <Star
                  className={`h-6 w-6 ${
                    star <= rating
                      ? "fill-accent text-accent"
                      : "text-border-soft"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Your Review *
        </label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about the vehicle condition, timing, and service experience..."
          className="w-full rounded-xl border border-border-soft bg-surface px-4 py-3 text-sm outline-none focus:border-forest focus:bg-white"
        />
      </div>

      <label className="mt-4 flex items-start gap-3 text-xs text-ink-muted cursor-pointer">
        <input
          type="checkbox"
          checked={consentGiven}
          onChange={(e) => setConsentGiven(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-forest"
        />
        <span>
          I consent to my name, rating, and review being displayed publicly on the GA Tours website once approved by an administrator.
        </span>
      </label>

      <button
        type="submit"
        disabled={loading}
        className="mt-6 rounded-full bg-ink px-7 py-3 text-sm font-semibold text-white transition hover:bg-forest disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Feedback"}
      </button>
    </form>
  );
}
