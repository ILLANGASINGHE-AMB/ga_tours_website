"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { ServiceSlug, Vehicle } from "@/types/cms";
import { VehicleCard } from "@/components/VehicleCard";
import { cn } from "@/lib/utils";

const FILTERS: { label: string; value: "all" | ServiceSlug }[] = [
  { label: "All Vehicles", value: "all" },
  { label: "Rent a Car", value: "rent-a-car" },
  { label: "Tourism", value: "tourism" },
  { label: "Wedding & Events", value: "wedding-and-events" },
];

export function FleetExplorer({ vehicles }: { vehicles: Vehicle[] }) {
  const [filter, setFilter] = useState<"all" | ServiceSlug>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (filter !== "all" && v.service !== filter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.categoryLabel.toLowerCase().includes(q) ||
        v.tagline.toLowerCase().includes(q) ||
        v.specs.fuelType.toLowerCase().includes(q) ||
        v.specs.transmission.toLowerCase().includes(q)
      );
    });
  }, [vehicles, filter, query]);

  return (
    <div>
      <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition",
                filter === item.value
                  ? "bg-ink text-white shadow-sm"
                  : "border border-border-soft bg-white text-ink-muted hover:border-ink hover:text-ink"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search vehicle, hybrid, SUV..."
            className="w-full rounded-full border border-border-soft bg-white py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition focus:border-forest"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border-soft bg-white py-16 text-center">
          <p className="font-serif text-xl text-ink">No matching vehicles found</p>
          <p className="mt-2 text-sm text-ink-muted">
            Try clearing your search or selecting another service category.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </div>
      )}
    </div>
  );
}
