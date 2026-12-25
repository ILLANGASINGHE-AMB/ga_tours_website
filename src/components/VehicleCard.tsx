import Link from "next/link";
import { Users, Fuel, Settings2, ArrowUpRight } from "lucide-react";
import type { Vehicle } from "@/types/cms";
import { formatServiceName } from "@/lib/utils";
import { getDisplayPrices } from "@/lib/pricing";

export function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const detailHref = `/${vehicle.service}/${vehicle.slug}`;
  const bookHref = `${detailHref}#inquire`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border-soft bg-white shadow-[0_2px_12px_rgba(18,22,28,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(18,22,28,0.08)]">
      <Link href={detailHref} className="relative block aspect-[4/3] overflow-hidden bg-surface-alt">
        <img
          src={vehicle.image}
          alt={vehicle.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-2">
          <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink shadow-sm backdrop-blur-sm">
            {formatServiceName(vehicle.service)}
          </span>
          {vehicle.featured && (
            <span className="rounded-full bg-ink/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent backdrop-blur-sm">
              Featured
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-dark">
              {vehicle.categoryLabel}
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              <Link href={detailHref} className="hover:text-forest transition">
                {vehicle.name}
              </Link>
            </h3>
          </div>
          <div className="text-right shrink-0">
            {(() => {
              const entries = getDisplayPrices(vehicle);
              if (entries.length === 0) {
                return (
                  <>
                    <p className="text-sm font-bold text-ink">On Request</p>
                    {vehicle.priceUnit && (
                      <p className="text-[10px] text-ink-muted">{vehicle.priceUnit}</p>
                    )}
                  </>
                );
              }
              if (entries.length === 1) {
                const e = entries[0];
                return (
                  <>
                    <p className="text-sm font-bold text-ink whitespace-nowrap">
                      {e.label ? `${e.label}: ` : ""}
                      {e.text}
                    </p>
                    {vehicle.priceUnit && (
                      <p className="text-[10px] text-ink-muted">{vehicle.priceUnit}</p>
                    )}
                  </>
                );
              }
              return (
                <div className="space-y-0.5">
                  {entries.map((entry) => (
                    <p key={entry.label} className="text-xs font-bold text-ink whitespace-nowrap">
                      {entry.label}: {entry.text}
                    </p>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted line-clamp-2">
          {vehicle.tagline}
        </p>

        {/* Key Specs */}
        <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-surface px-3 py-2.5 text-[11px] font-medium text-ink-muted">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-forest shrink-0" />
            <span className="truncate">{vehicle.specs.capacity.replace(" Passengers", " Pax")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Settings2 className="h-3.5 w-3.5 text-forest shrink-0" />
            <span className="truncate">{vehicle.specs.transmission}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Fuel className="h-3.5 w-3.5 text-forest shrink-0" />
            <span className="truncate">{vehicle.specs.fuelType}</span>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2.5 pt-1 mt-auto">
          <Link
            href={bookHref}
            className="flex-1 rounded-full bg-ink px-4 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-forest"
          >
            {vehicle.service === "wedding-and-events" ? "Request Quote" : "Inquire"}
          </Link>
          <Link
            href={detailHref}
            className="inline-flex items-center justify-center gap-1 rounded-full border border-border-soft px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-ink"
          >
            Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
