# Workflows — STROX CRM

> Defines the lifecycle of a pharmacy record and all allowed state transitions. This is the implementation contract for status mutation logic.

---

## Pharmacy Status Lifecycle

```
                    ┌─────────────────────────────────────────┐
                    │                                         │
                    ▼                                         │
[ Import ] ──► prospect ──► contacted ──► onboarding ──► client
                    │           │              │              │
                    └───────────┴──────────────┴──────────────┘
                                        │
                                        ▼
                                    inactive ──► prospect (re-activate)
```

---

## Allowed Transitions Table

| From | To | Trigger | Auto-Log Entry? |
| :--- | :--- | :--- | :--- |
| *(import)* | `prospect` | CSV seeding or manual create | No — system import |
| `prospect` | `contacted` | Admin updates status | Yes — `status_change` |
| `contacted` | `onboarding` | Admin updates status | Yes — `status_change` |
| `onboarding` | `client` | Admin updates status | Yes — `status_change` |
| `any` | `inactive` | Admin deactivates | Yes — `status_change` |
| `inactive` | `prospect` | Admin re-activates | Yes — `status_change` |

### Disallowed Transitions
The following transitions are **rejected by the server-side validation layer**:

- `prospect` → `onboarding` (must pass through `contacted` first)
- `prospect` → `client` (must traverse full pipeline)
- `contacted` → `client` (must pass through `onboarding` first)
- `client` → any active state (except `inactive`)
- `inactive` → anything other than `prospect`

---

## Automatic Status Change Log

Every status change — whether triggered by the Admin UI or a server-side action — **must** automatically create an `interaction_log` entry:

```json
{
  "pharmacy_id": "<pharmacy uuid>",
  "author": "<admin username>",
  "type": "status_change",
  "body": "Status changed from contacted to onboarding.",
  "created_at": "<system UTC timestamp>"
}
```

This log entry is **system-generated** and must not be editable or deletable by users.

---

## Manual Interaction Log Workflow

An Admin can create a manual interaction log entry at any time for any pharmacy, regardless of its current status:

1. Admin opens Pharmacy Detail slide-over.
2. Admin selects interaction type: `call`, `email`, `visit`, or `note`.
3. Admin enters body text (max 2,000 characters).
4. Admin submits — entry is saved with system timestamp and author.
5. New entry appears at the top of the interaction history list.

**Rules:**
- `author` is always the currently authenticated admin — not user-editable.
- `timestamp` is always system-set UTC — not user-editable.
- Entries are append-only. No edit or delete in MVP.
- `status_change` type cannot be manually selected — it is reserved for automated system entries.

---

## Status Transition UI Flow

1. Admin clicks pharmacy marker on map.
2. Pharmacy Detail slide-over opens.
3. Admin views current status and allowed next steps.
4. Admin selects a new status from a dropdown (only valid next states shown — invalid transitions hidden, not disabled-grayed).
5. Admin confirms the transition.
6. Client sends mutation to Supabase.
7. Server validates transition is allowed.
8. On success: `pharmacies.status` updated, `updated_at` stamped, automatic `interaction_log` entry created.
9. UI optimistically updates marker color and detail panel status badge.
10. TanStack Query invalidates relevant cache keys.

---

## Data Import Workflow

See [docs/data/seeding-runbook.md](../data/seeding-runbook.md) for full runbook.

Summary:
1. Validate CSV against contract.
2. Geocode addresses (batch, with retry and fallback).
3. Upsert records into `pharmacies` using `accreditation_number` as dedupe key.
4. All imported records default to `prospect`.
5. Unresolved geocodes exported to `geocode-failures.csv` for manual review.
6. Import report generated: totals for imported, skipped (duplicates), failed, unresolved geocodes.
