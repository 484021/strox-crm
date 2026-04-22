# API Contracts — STROX CRM

> Defines query semantics, mutation contracts, error model, and pagination rules for all data operations. The Supabase JS client is used directly (no custom REST API layer in MVP). This document governs how the frontend interacts with Supabase.

---

## Principles

1. **All queries operate within RLS** — no service role key in frontend code.
2. **Minimal projection** — map pin queries select only the columns needed for rendering; full records are fetched only on demand.
3. **Optimistic updates** — status and log mutations update the TanStack Query cache immediately before server confirmation; rolled back on error.
4. **No silent failures** — all mutations must surface errors to the user via toast/alert.

---

## Query: Fetch Pharmacies for Map (Viewport-Driven)

**Hook:** `usePharmacies(bounds, statusFilter)`

**Supabase call:**
```typescript
supabase
  .from('pharmacies')
  .select('id, company_name, status, latitude, longitude')
  .not('latitude', 'is', null)
  .gte('latitude', bounds.south)
  .lte('latitude', bounds.north)
  .gte('longitude', bounds.west)
  .lte('longitude', bounds.east)
  .in('status', statusFilter.length > 0 ? statusFilter : ALL_STATUSES)
```

**Returns:** Array of `{ id, company_name, status, latitude, longitude }`

**Cache key:** `['pharmacies', 'map', bounds, statusFilter]`

**Stale time:** 60 seconds (map data changes infrequently during a session)

**Error behavior:** Toast with message "Failed to load pharmacies. Please refresh." Do not crash the map.

---

## Query: Fetch Pharmacy Detail

**Hook:** `usePharmacyDetail(pharmacyId)`

**Supabase call:**
```typescript
supabase
  .from('pharmacies')
  .select(`
    id, accreditation_number, company_name, address_line_1,
    city, postal_code, phone, fax, status,
    latitude, longitude, geocode_confidence,
    created_at, updated_at
  `)
  .eq('id', pharmacyId)
  .single()
```

**Returns:** Single pharmacy record (all columns except `interaction_logs` — fetched separately).

**Cache key:** `['pharmacies', 'detail', pharmacyId]`

**Stale time:** 30 seconds

---

## Query: Fetch Interaction Logs

**Hook:** `useInteractionLogs(pharmacyId, page)`

**Supabase call:**
```typescript
supabase
  .from('interaction_logs')
  .select('id, author, type, body, created_at')
  .eq('pharmacy_id', pharmacyId)
  .order('created_at', { ascending: false })
  .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
```

**Pagination:** Page size = 20 entries. Cursor-based preferred for UX; offset acceptable for MVP.

**Returns:** Array of `{ id, author, type, body, created_at }`

**Cache key:** `['interaction_logs', pharmacyId, page]`

---

## Mutation: Update Pharmacy Status

**Hook:** `useUpdatePharmacyStatus()`

**Pre-condition:** Client validates the transition is allowed (see `docs/product/workflows.md`) before sending — but server also validates.

**Supabase call:**
```typescript
// Option A: Direct update (validate transition in a DB function or Edge Function)
supabase
  .from('pharmacies')
  .update({ status: newStatus })
  .eq('id', pharmacyId)
  .select('id, status, updated_at')
  .single()
```

**Server-side validation:** A Supabase database function `validate_status_transition(old_status, new_status)` must be called before the UPDATE. If the transition is invalid, it raises an exception (status 422 equivalent).

**Automatic side effect:** A database trigger on `pharmacies` AFTER UPDATE on `status` must insert a `status_change` entry into `interaction_logs`:
```sql
INSERT INTO interaction_logs (pharmacy_id, author, type, body)
VALUES (NEW.id, current_setting('app.current_user'), 'status_change',
        'Status changed from ' || OLD.status || ' to ' || NEW.status || '.');
```

**Optimistic update:** Immediately update the cached pharmacy status in TanStack Query before server responds. Roll back on error.

**On success:**
- Invalidate `['pharmacies', 'detail', pharmacyId]`
- Invalidate `['pharmacies', 'map', ...]` (all map cache entries)
- Invalidate `['interaction_logs', pharmacyId, ...]`

**Error responses:**

| Error | User message |
| :--- | :--- |
| Invalid transition | "This status change is not allowed." |
| Unauthenticated | Redirect to login |
| Network error | "Failed to update status. Please try again." |

---

## Mutation: Create Interaction Log Entry

**Hook:** `useCreateInteractionLog()`

**Supabase call:**
```typescript
supabase
  .from('interaction_logs')
  .insert({
    pharmacy_id: pharmacyId,
    author: currentUser.username,
    type: entryType,           // 'call' | 'email' | 'visit' | 'note'
    body: entryBody,
  })
  .select('id, author, type, body, created_at')
  .single()
```

**Validation (client-side, before sending):**
- `type` must be one of `call`, `email`, `visit`, `note` — never `status_change` (reserved for system).
- `body` must be non-empty and ≤ 2,000 characters.
- `author` must be the current authenticated user's username — never user-supplied.

**On success:** Prepend new entry to `['interaction_logs', pharmacyId, 0]` cache and clear form.

**On error:** Toast with "Failed to save log entry. Please try again."

---

## Error Model

All Supabase errors are handled uniformly:

| HTTP Status | Meaning | UI Action |
| :--- | :--- | :--- |
| 401 | Unauthenticated | Redirect to `/login` |
| 403 | RLS policy denied | Toast: "You don't have permission." |
| 404 | Record not found | Toast: "Record not found." + close panel |
| 422 | Validation failure (transition) | Toast: specific validation message |
| 5xx | Server error | Toast: "Something went wrong. Please try again." |
| Network error | Offline / timeout | Toast: "Network error. Check connection." |

---

## Data Types (TypeScript)

```typescript
type PharmacyStatus = 'prospect' | 'contacted' | 'onboarding' | 'client' | 'inactive';
type InteractionType = 'call' | 'email' | 'visit' | 'note' | 'status_change';

interface PharmacyPin {
  id: string;
  company_name: string;
  status: PharmacyStatus;
  latitude: number;
  longitude: number;
}

interface PharmacyDetail {
  id: string;
  accreditation_number: string;
  company_name: string;
  address_line_1: string | null;
  city: string | null;
  postal_code: string | null;
  phone: string | null;
  fax: string | null;
  status: PharmacyStatus;
  latitude: number | null;
  longitude: number | null;
  geocode_confidence: number | null;
  created_at: string;
  updated_at: string;
}

interface InteractionLog {
  id: string;
  author: string;
  type: InteractionType;
  body: string;
  created_at: string;
}
```
