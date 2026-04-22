# Glossary — STROX CRM

> Canonical definitions for all business terms used in STROX CRM. When in doubt, refer here. These terms govern the DB schema, UI labels, code naming, and documentation.

---

## Core Entities

### Pharmacy
A licensed Ontario pharmacy registered with the Ontario College of Pharmacists (OCP). Source data is the `OCPSearch.csv` dataset (~6,582 records as of import date). In the system, a pharmacy is a single row in the `pharmacies` table.

### Accreditation Number
The unique OCP-issued identifier for each pharmacy. Used as the dedupe key during CSV import. Maps to the `accreditation_number` column.

### Lead / Prospect
A pharmacy that has been imported but not yet contacted by STROX sales. **System value: `prospect`.** In UI, displayed as "Prospect."

### Active Client
A pharmacy that has completed onboarding and is an active STROX delivery partner. **System value: `client`.** In UI, displayed as "Active Client."

### Interaction Log
A single timestamped record of a sales or operations action taken on a pharmacy. Stored in the `interaction_logs` table. Every entry has an `author`, `timestamp`, `type`, and `body`. Cannot be edited or deleted after creation.

---

## Status Values (Canonical Enum)

> These are the **only** valid values for the `pharmacy_status` enum. Never use synonyms.

| System Value | UI Label | Definition |
| :--- | :--- | :--- |
| `prospect` | Prospect | OCP pharmacy imported but not yet contacted. Default status. |
| `contacted` | Contacted | STROX sales has initiated outreach (call, email, or visit). |
| `onboarding` | Onboarding | Agreement or letter of intent signed; setup in progress. |
| `client` | Active Client | Fully onboarded; active STROX delivery partner. |
| `inactive` | Inactive | Churned, declined partnership, or removed from pipeline. |

**Forbidden synonyms (never use as system values):** `lead`, `partner`, `active`, `pending`, `new`, `active_client`, `converted`.

---

## Interaction Log Types (Canonical Enum)

| System Value | Definition |
| :--- | :--- |
| `call` | Phone call with pharmacy contact. |
| `email` | Email sent to or received from pharmacy. |
| `visit` | In-person site visit by a STROX sales or ops representative. |
| `note` | Internal admin note — no external contact made. |
| `status_change` | Automatic entry created when pharmacy status changes. Body records old → new status. |

---

## Roles (MVP)

| System Value | Definition |
| :--- | :--- |
| `admin` | Only role in MVP. Full read/write access to all records and actions. |

Post-MVP roles (`sales_rep`, `ops_manager`) are defined in [docs/product/user-roles-permissions.md](user-roles-permissions.md) as future placeholders.

---

## Other Terms

### OCP
Ontario College of Pharmacists. The regulatory body that issues accreditation numbers and publishes the pharmacy dataset used to seed the system.

### Geocoding
The process of converting a text address (street, city, postal code) into geographic coordinates (latitude, longitude) for map display.

### Geocode Confidence
A provider-supplied score (0.0–1.0) indicating how certain the geocoding result is. Records below the confidence threshold are flagged for manual review.

### Supercluster
The JavaScript library used to group nearby pharmacy map pins into cluster markers at lower zoom levels, ensuring map performance with large datasets.

### RLS (Row-Level Security)
A Supabase/PostgreSQL feature that enforces per-row access control at the database level. Ensures unauthenticated or low-privilege users receive zero rows regardless of query design.

### Extension Boundary
An explicit seam in the system architecture where a post-MVP feature can be attached without modifying the core MVP schema or components. Defined in [docs/architecture/overview.md](../architecture/overview.md).
