import { USE_SUPABASE, supabaseHeaders, supabaseUrl } from "@/lib/backend";
import { addActivity, readDb, updateDb } from "@/lib/store";
import {
  DEFAULT_NIC_EXPIRY_HOURS,
  clampExpiryHours,
  deletePrivateRentalDocs,
} from "@/lib/rentalDocs";
import type { CustomerRecord, RentalDocSettings } from "@/types/cms";

const DEFAULT_SETTINGS: RentalDocSettings = {
  nicExpiryHours: DEFAULT_NIC_EXPIRY_HOURS,
  autoDeleteExpired: false,
};

function isMissingTable(status: number, body: string): boolean {
  if (status === 404) return true;
  return body.includes("PGRST205") || body.includes("does not exist");
}

interface CustomerRow {
  id: string;
  reference: string;
  service: string;
  vehicle_id: string;
  vehicle_name: string;
  customer_name: string;
  nic_number: string;
  phone: string;
  address: string;
  email: string;
  pickup_date: string;
  return_date: string;
  pickup_time: string;
  pickup_location: string;
  special_notes: string;
  estimated_total: string;
  customer_type?: string;
  nic_front_path: string;
  nic_back_path: string;
  nic_expires_at: string;
  created_at: string;
}

interface RentalSettingsRow {
  id: string;
  nic_expiry_hours: number;
  auto_delete_expired: boolean;
}

function mapRow(r: CustomerRow): CustomerRecord {
  return {
    id: r.id,
    reference: r.reference || "",
    service: r.service || "rent-a-car",
    vehicleId: r.vehicle_id || "",
    vehicleName: r.vehicle_name || "",
    customerName: r.customer_name || "",
    nicNumber: r.nic_number || "",
    phone: r.phone || "",
    address: r.address || "",
    email: r.email || "",
    pickupDate: r.pickup_date || "",
    returnDate: r.return_date || "",
    pickupTime: r.pickup_time || "",
    pickupLocation: r.pickup_location || "",
    specialNotes: r.special_notes || "",
    estimatedTotal: r.estimated_total || "",
    ...(r.customer_type === "foreign" || r.customer_type === "local"
      ? { customerType: r.customer_type }
      : {}),
    nicFrontPath: r.nic_front_path || "",
    nicBackPath: r.nic_back_path || "",
    nicExpiresAt: r.nic_expires_at || r.created_at || new Date().toISOString(),
    createdAt: r.created_at || new Date().toISOString(),
  };
}

function toRow(c: CustomerRecord): CustomerRow {
  return {
    id: c.id,
    reference: c.reference,
    service: c.service || "rent-a-car",
    vehicle_id: c.vehicleId,
    vehicle_name: c.vehicleName,
    customer_name: c.customerName,
    nic_number: c.nicNumber,
    phone: c.phone,
    address: c.address,
    email: c.email,
    pickup_date: c.pickupDate,
    return_date: c.returnDate,
    pickup_time: c.pickupTime,
    pickup_location: c.pickupLocation,
    special_notes: c.specialNotes,
    estimated_total: c.estimatedTotal,
    customer_type: c.customerType === "foreign" ? "foreign" : "local",
    nic_front_path: c.nicFrontPath,
    nic_back_path: c.nicBackPath,
    nic_expires_at: c.nicExpiresAt,
    created_at: c.createdAt,
  };
}

/* ---------- Rental NIC Expiry Settings ---------- */

export async function getRentalDocSettings(): Promise<RentalDocSettings> {
  if (USE_SUPABASE) {
    try {
      const res = await fetch(
        `${supabaseUrl()}/rest/v1/rental_settings?id=eq.default&select=id,nic_expiry_hours,auto_delete_expired&limit=1`,
        { headers: supabaseHeaders(), cache: "no-store" }
      );
      if (res.ok) {
        const rows = (await res.json()) as RentalSettingsRow[];
        if (rows[0]) {
          return {
            nicExpiryHours: clampExpiryHours(rows[0].nic_expiry_hours),
            autoDeleteExpired: Boolean(rows[0].auto_delete_expired),
          };
        }
      }
    } catch {
      // Fall back to site_data below
    }
  }

  const db = await readDb();
  const saved = db.rentalDocSettings;
  if (!saved) return { ...DEFAULT_SETTINGS };
  return {
    nicExpiryHours: clampExpiryHours(saved.nicExpiryHours),
    autoDeleteExpired: Boolean(saved.autoDeleteExpired),
  };
}

export async function saveRentalDocSettings(
  next: RentalDocSettings,
  actor?: string
): Promise<RentalDocSettings> {
  const clean: RentalDocSettings = {
    nicExpiryHours: clampExpiryHours(next.nicExpiryHours),
    autoDeleteExpired: Boolean(next.autoDeleteExpired),
  };

  if (USE_SUPABASE) {
    try {
      const res = await fetch(`${supabaseUrl()}/rest/v1/rental_settings?on_conflict=id`, {
        method: "POST",
        headers: supabaseHeaders({
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        }),
        body: JSON.stringify([
          {
            id: "default",
            nic_expiry_hours: clean.nicExpiryHours,
            auto_delete_expired: clean.autoDeleteExpired,
          },
        ]),
        cache: "no-store",
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        if (!isMissingTable(res.status, txt)) {
          throw new Error(`Could not save rental settings (${res.status}).`);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("Could not save")) throw err;
    }
  }

  await updateDb((db) => {
    db.rentalDocSettings = clean;
    if (actor) {
      addActivity(
        db,
        actor,
        "Updated NIC Expiry",
        "Customer Details",
        `Set NIC expiration to ${clean.nicExpiryHours}h (auto-delete: ${clean.autoDeleteExpired ? "ON" : "OFF"}).`
      );
    }
  });
  return clean;
}

/* ---------- Customer Records ---------- */

export async function listCustomerRecords(): Promise<CustomerRecord[]> {
  if (USE_SUPABASE) {
    try {
      const res = await fetch(
        `${supabaseUrl()}/rest/v1/customer_records?select=*&order=created_at.desc`,
        { headers: supabaseHeaders(), cache: "no-store" }
      );
      if (res.ok) {
        const rows = (await res.json()) as CustomerRow[];
        return rows.map(mapRow);
      }
    } catch {
      // Fall back to site_data below
    }
  }

  const db = await readDb();
  return [...(db.customerRecords ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getCustomerRecordById(id: string): Promise<CustomerRecord | null> {
  if (!id || id.length > 80) return null;

  if (USE_SUPABASE) {
    try {
      const res = await fetch(
        `${supabaseUrl()}/rest/v1/customer_records?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
        { headers: supabaseHeaders(), cache: "no-store" }
      );
      if (res.ok) {
        const rows = (await res.json()) as CustomerRow[];
        return rows[0] ? mapRow(rows[0]) : null;
      }
    } catch {
      // Fall back to site_data below
    }
  }

  const db = await readDb();
  return (db.customerRecords ?? []).find((r) => r.id === id) ?? null;
}

export async function createCustomerRecord(record: CustomerRecord): Promise<void> {
  let savedInSql = false;

  if (USE_SUPABASE) {
    const fullRow = toRow(record);
    let res = await fetch(`${supabaseUrl()}/rest/v1/customer_records`, {
      method: "POST",
      headers: supabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify([fullRow]),
      cache: "no-store",
    });
    if (res.ok) {
      savedInSql = true;
    } else {
      const txt = await res.text().catch(() => "");
      // Migration 15 not applied yet on live Supabase: retry without customer_type
      if (
        txt.includes("customer_type") &&
        (txt.includes("PGRST204") || txt.includes("42703") || txt.includes("Could not find"))
      ) {
        const { customer_type: _ct, ...rowWithoutType } = fullRow;
        void _ct;
        res = await fetch(`${supabaseUrl()}/rest/v1/customer_records`, {
          method: "POST",
          headers: supabaseHeaders({
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          }),
          body: JSON.stringify([rowWithoutType]),
          cache: "no-store",
        });
        if (res.ok) savedInSql = true;
      } else if (!isMissingTable(res.status, txt)) {
        console.error(`Supabase insert customer_records failed (${res.status}):`, txt);
      }
    }
  }

  // Always mirror in site_data for local dev & pre-migration resilience
  try {
    await updateDb((db) => {
      if (!savedInSql) {
        const existing = db.customerRecords ?? [];
        db.customerRecords = [record, ...existing.filter((x) => x.id !== record.id)].slice(0, 500);
      }
      addActivity(
        db,
        "Public Visitor",
        "Rental NIC Uploaded",
        record.customerName,
        `${record.vehicleName || "Vehicle"} (${record.service}) · Ref ${record.reference}`
      );
    });
  } catch (err) {
    console.error("Could not mirror customer record to site_data:", err);
  }
}

export async function updateCustomerRecordExpiry(
  id: string,
  nicExpiresAtIso: string
): Promise<CustomerRecord | null> {
  if (USE_SUPABASE) {
    const res = await fetch(
      `${supabaseUrl()}/rest/v1/customer_records?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: supabaseHeaders({
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify({ nic_expires_at: nicExpiresAtIso }),
        cache: "no-store",
      }
    );
    if (res.ok) {
      const rows = (await res.json()) as CustomerRow[];
      if (rows[0]) return mapRow(rows[0]);
    }
  }

  return updateDb((db, tx): CustomerRecord | null => {
    const list = db.customerRecords ?? [];
    const idx = list.findIndex((r) => r.id === id);
    if (idx < 0) {
      tx.noWrite();
      return null;
    }
    const updated: CustomerRecord = { ...list[idx], nicExpiresAt: nicExpiresAtIso };
    db.customerRecords = list.map((r, i) => (i === idx ? updated : r));
    return updated;
  });
}

/** Recalculate `nicExpiresAt` for every existing customer record from `createdAt + expiryHours`. */
export async function recalculateAllCustomerExpiries(expiryHours: number): Promise<number> {
  const hours = clampExpiryHours(expiryHours);
  const records = await listCustomerRecords();
  let updatedCount = 0;

  for (const r of records) {
    const baseMs = new Date(r.createdAt).getTime();
    if (Number.isNaN(baseMs)) continue;
    const nextIso = new Date(baseMs + hours * 3600 * 1000).toISOString();
    const res = await updateCustomerRecordExpiry(r.id, nextIso);
    if (res) updatedCount += 1;
  }

  return updatedCount;
}

export async function deleteCustomerRecord(id: string, actor?: string): Promise<boolean> {
  const target = await getCustomerRecordById(id);
  if (!target) return false;

  // Delete stored private NIC images first
  await deletePrivateRentalDocs([target.nicFrontPath, target.nicBackPath].filter(Boolean));

  if (USE_SUPABASE) {
    const res = await fetch(
      `${supabaseUrl()}/rest/v1/customer_records?id=eq.${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: supabaseHeaders(),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      if (!isMissingTable(res.status, txt)) {
        throw new Error(`Could not delete customer record (${res.status}).`);
      }
    }
  }

  await updateDb((db) => {
    db.customerRecords = (db.customerRecords ?? []).filter((r) => r.id !== id);
    if (actor) {
      addActivity(
        db,
        actor,
        "Deleted Customer Record",
        target.customerName,
        `Removed record & NIC photos (Ref ${target.reference || target.id}).`
      );
    }
  });
  return true;
}

/**
 * Remove expired NIC photo files from private storage and clear their paths on expired records
 * (or optionally delete the expired records completely).
 */
export async function purgeExpiredCustomerRecords(
  actor?: string
): Promise<{ removedRecords: number; removedFiles: number }> {
  const now = Date.now();
  const all = await listCustomerRecords();
  const expired = all.filter((r) => {
    const exp = new Date(r.nicExpiresAt).getTime();
    return Number.isFinite(exp) && exp <= now;
  });

  if (expired.length === 0) {
    return { removedRecords: 0, removedFiles: 0 };
  }

  const pathsToDelete = expired
    .flatMap((r) => [r.nicFrontPath, r.nicBackPath])
    .filter(Boolean);
  const deletedFiles = await deletePrivateRentalDocs(pathsToDelete);

  const expiredIds = new Set(expired.map((r) => r.id));

  if (USE_SUPABASE) {
    for (const id of expiredIds) {
      await fetch(
        `${supabaseUrl()}/rest/v1/customer_records?id=eq.${encodeURIComponent(id)}`,
        { method: "DELETE", headers: supabaseHeaders(), cache: "no-store" }
      ).catch(() => {});
    }
  }

  await updateDb((db) => {
    db.customerRecords = (db.customerRecords ?? []).filter((r) => !expiredIds.has(r.id));
    if (actor) {
      addActivity(
        db,
        actor,
        "Purged Expired NICs",
        "Customer Details",
        `Removed ${expired.length} expired record(s) and ${deletedFiles.length} NIC photo(s).`
      );
    }
  });

  return { removedRecords: expired.length, removedFiles: deletedFiles.length };
}
