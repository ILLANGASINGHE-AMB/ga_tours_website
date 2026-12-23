import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function NotFound() {
  return (
    <PublicShell>
    <div className="min-h-[calc(100vh-74px)] flex items-center justify-center bg-surface px-6 py-24">
      <div className="max-w-lg text-center">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-dark">
          <Compass className="h-7 w-7" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-dark">
          Error 404
        </p>
        <h1 className="mt-3 font-serif text-4xl font-semibold text-ink">
          Page not found
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">
          The page you are looking for may have moved or is no longer available. Let us guide you back to our fleet or homepage.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-forest"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <Link
            href="/our-fleet"
            className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:border-ink"
          >
            Explore Our Fleet
          </Link>
        </div>
      </div>
    </div>
    </PublicShell>
  );
}

