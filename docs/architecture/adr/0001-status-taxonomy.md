# ADR 0001 — Canonical Status Taxonomy

| Field | Value |
| :--- | :--- |
| **ADR Number** | 0001 |
| **Title** | Canonical pharmacy status taxonomy |
| **Status** | Accepted |
| **Date** | 2026-04-21 |
| **Deciders** | Product Lead, Tech Lead |

---

## Context

The STROX CRM needs a pipeline status model for pharmacies — from initial prospect through to active delivery partner. Three conflicting status vocabularies were present in early planning:

1. **UI/feature language:** Lead, Contacted, Partner, Inactive
2. **Original schema draft:** prospect, contacted, onboarding, client, inactive
3. **Map color labels:** General Leads/Prospects, Pending Onboarding, Active STROX Clients

This inconsistency would cause:
- Database enum values diverging from UI labels.
- Code that mixes system values with display strings.
- Analytics queries that are unreliable as synonyms accumulate.
- New contributors using the wrong terms, creating silent drift.

---

## Decision

Adopt a single canonical enum with these five values for all system code, database constraints, UI labels, and documentation:

| Enum Value | Display Label |
| :--- | :--- |
| `prospect` | Prospect |
| `contacted` | Contacted |
| `onboarding` | Onboarding |
| `client` | Active Client |
| `inactive` | Inactive |

**Map colors are presentation-only.** The `status` enum value is the source of truth. UI components derive map color from the enum — not the other way around.

**Forbidden synonyms:** `lead`, `partner`, `active`, `pending`, `new`, `active_client`, `converted`. These must never appear as system state values.

---

## Rationale

- **`prospect`** over `lead`: `lead` is informal sales slang and conflicts with the broader "lead management" concept in the product name. `prospect` is precise and unambiguous.
- **`onboarding`** fills the gap: the original UI draft skipped directly from `contacted` to `partner`/`client`. Adding `onboarding` correctly models the real sales workflow (agreement signed but not yet active).
- **`client`** over `partner`/`active_client`: shorter, clearer, and standard CRM terminology.
- **`inactive`** retained: already in the original schema and unambiguous.
- **Five values** covers the full MVP lifecycle with no gaps or overlaps.

---

## Consequences

### Positive
- Single source of truth across DB, code, and docs.
- No translation layer between API responses and UI display.
- Consistent analytics queries.
- Clear contract for future agents and contributors — see `AGENTS.md §2`.

### Negative
- Any future status (e.g., `churned`, `do_not_contact`) requires an ADR update and a DB enum migration.
- The map color assignments are tied to this enum — color changes require a UI-only update.

---

## Superseded Decisions

- The "Lead, Contacted, Partner, Inactive" label set from early feature discussions is superseded by this ADR.
- The color-label approach ("General Leads/Prospects", "Active STROX Clients") is superseded — colors are now derived from enum values.

---

## Related Documents

- `prd.md §3` — Canonical status taxonomy reference
- `docs/product/glossary.md` — Status value definitions
- `docs/product/workflows.md` — Allowed transitions
- `docs/data/schema.md` — `pharmacy_status` enum DDL
- `AGENTS.md §2` — Agent constraint on status synonyms
