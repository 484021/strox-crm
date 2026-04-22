# PRD: STROX CRM MVP (Pharmacy Management System)

> **Last Updated:** 2026-04-21
> **Status:** Approved for Implementation
> **Canonical Status Set:** `prospect` · `contacted` · `onboarding` · `client` · `inactive`

---

## 1. Project Overview

**STROX** is a medical logistics company delivering medication from pharmacies to patients. The **STROX CRM** manages the sales pipeline, visualizes market density across Ontario, and will eventually handle driver logistics.

The MVP focuses on a high-performance map interface to manage over 6,500 pharmacy leads and active clients.

---

## 2. Target Users

| Role | Responsibilities |
| :--- | :--- |
| **Admin** | Full access: view map, edit status, write interaction logs, manage all records. Only role in MVP. |
| *(Sales Rep — Post-MVP)* | Create interaction logs, view records, advance pipeline stages. |
| *(Ops Manager — Post-MVP)* | View-only analytics and map; no record mutations. |

> **MVP Access Model:** Single `admin` role only. Multi-role RBAC is a post-MVP expansion (see [docs/product/user-roles-permissions.md](docs/product/user-roles-permissions.md)).

---

## 3. Canonical Status Taxonomy

All system logic, UI labels, DB constraints, and map colors derive from this single enum. Map colors are **presentation-only**; the status enum is the source of truth.

| Status Value | Human Label | Map Color | Description |
| :--- | :--- | :--- | :--- |
| `prospect` | Prospect | Grey | OCP pharmacy not yet contacted. Default for all imported records. |
| `contacted` | Contacted | Blue | Outreach has been initiated. |
| `onboarding` | Onboarding | Yellow/Orange | Agreement signed; onboarding in progress. |
| `client` | Active Client | Green | Active STROX delivery partner. |
| `inactive` | Inactive | Red | Churned, declined, or removed from pipeline. |

### Allowed Transitions

```
prospect    → contacted
contacted   → onboarding
onboarding  → client
any         → inactive   (Admin can deactivate at any stage)
inactive    → prospect   (Admin can re-activate)
```

Every status change automatically creates an `interaction_log` entry of type `status_change`.

---

## 4. Core Features (MVP)

### A. High-Performance Interactive Map

* **Ontario-Wide Visualization:** Plot all 6,582 pharmacies from the OCP dataset.
* **Marker Clustering:** Supercluster for performant rendering at all zoom levels.
* **Color-Coded Markers** (presentation only; status enum is source of truth):
    * **Grey:** `prospect`
    * **Blue:** `contacted`
    * **Yellow/Orange:** `onboarding`
    * **Green:** `client`
    * **Red:** `inactive`
* **Geographical Search:** Search bar to jump to specific cities (e.g., Mississauga, Brampton, Toronto).
* **Status Filter:** Multi-select filter to show/hide markers by one or more statuses.

### B. Lead & Client Management

* **Pharmacy Detail Panel:** Slide-over panel (shadcn `Sheet`) displaying:
    * Accreditation Number
    * Full Address, Phone, and Fax
    * Current Status (`prospect` | `contacted` | `onboarding` | `client` | `inactive`)
    * Interaction Log history (newest-first, paginated)
* **Status Workflow:** Advance a pharmacy through allowed transitions (see §3). Transitions are validated server-side and automatically logged.
* **Interaction Logs:** Each log entry captures:
    * `author` — Admin username who created the entry.
    * `timestamp` — UTC creation time (system-set, not user-editable).
    * `type` — One of: `call`, `email`, `visit`, `note`, `status_change`.
    * `body` — Free-text content of the interaction (max 2,000 characters).

### C. Data & Integration

* **Database Seeding:** Import and sanitize the provided `OCPSearch.csv` (~6,500 rows). See [docs/data/csv-contract.md](docs/data/csv-contract.md).
* **Geocoding Pipeline:** Convert CSV addresses to Lat/Long coordinates. See [docs/data/geocoding-pipeline.md](docs/data/geocoding-pipeline.md).

---

## 5. Non-Functional Requirements (MVP Targets)

| Concern | Target |
| :--- | :--- |
| Map initial load | Full dataset renders to interactive state in < 3 s on standard broadband. |
| Cluster pan/zoom | < 200 ms re-render on viewport change. |
| Status/filter change | UI reflects new state in < 500 ms. |
| Pharmacy detail load | Panel data loads in < 1 s after marker click. |
| Data import | ≥ 99% of CSV rows imported or explicitly flagged — no silent failures. |
| Geocode success rate | ≥ 95% of records resolve to coordinates; remainder exported to manual-review file. |
| Availability | 99% uptime during business hours (Eastern Time). |
| Concurrent users | Supports up to 10 concurrent admin sessions in MVP. |

---

## 6. Authentication & Access Control

* **Provider:** Supabase Auth (email + password for MVP).
* **MVP Role:** `admin` only. All authenticated users have full read/write access.
* **Session Duration:** 8-hour sliding window; re-authentication required after expiry.
* **Password Policy:** Minimum 12 characters, enforced at registration.
* **MFA:** Recommended but not enforced in MVP; enforce as post-MVP gate.
* **Invite Flow:** Admin accounts created via Supabase dashboard invite only. No public sign-up endpoint.
* **Row-Level Security (RLS):** Supabase RLS policies enforce that only authenticated `admin` users can read or mutate pharmacy and interaction-log records. Unauthenticated requests receive zero rows. See [docs/security/rbac-rls.md](docs/security/rbac-rls.md).

---

## 7. Technical Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| UI Components | shadcn/ui (Sheet, Table, Button, Badge, Command) |
| Maps | Mapbox GL JS + Supercluster |
| Backend / Database | Supabase (PostgreSQL + Auth + Storage) |
| Data Fetching | TanStack Query v5 |

---

## 8. Database Schema (Supabase)

### Table: `pharmacies`

| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | Primary Key (`gen_random_uuid()`). |
| `accreditation_number` | `text` | Unique, NOT NULL. OCP identifier — dedupe key for import. |
| `company_name` | `text` | NOT NULL. |
| `address_line_1` | `text` | |
| `city` | `text` | Indexed for city-filter queries. |
| `postal_code` | `text` | |
| `phone` | `text` | |
| `fax` | `text` | |
| `status` | `pharmacy_status` | Enum (see §3). Default: `prospect`. |
| `latitude` | `float8` | Nullable until geocoded. |
| `longitude` | `float8` | Nullable until geocoded. |
| `geocode_confidence` | `float4` | Provider confidence score (0–1). |
| `created_at` | `timestamptz` | Default: `now()`. |
| `updated_at` | `timestamptz` | Auto-updated via trigger on every row change. |

### Table: `interaction_logs`

| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | Primary Key. |
| `pharmacy_id` | `uuid` | FK → `pharmacies.id` ON DELETE CASCADE. |
| `author` | `text` | Admin username. NOT NULL. |
| `type` | `interaction_type` | Enum: `call`, `email`, `visit`, `note`, `status_change`. |
| `body` | `text` | Max 2,000 chars. NOT NULL. |
| `created_at` | `timestamptz` | Default: `now()`. System-set; not user-editable. |

### Enums

* **`pharmacy_status`:** `prospect` | `contacted` | `onboarding` | `client` | `inactive`
* **`interaction_type`:** `call` | `email` | `visit` | `note` | `status_change`

> Full DDL, indexes, constraints, RLS policies, and migration conventions: [docs/data/schema.md](docs/data/schema.md).

---

## 9. Implementation Roadmap

### Phase 0 — Foundations *(Pre-Development)*
1. Set up three Supabase projects: Local (local Docker or cloud dev), Staging, Production.
2. Confirm geocoding provider API key and quota.
3. Review and approve this PRD and all `docs/` files.

### Phase 1 — Data Pipeline
1. **Sanitization:** Validate `OCPSearch.csv` against [docs/data/csv-contract.md](docs/data/csv-contract.md).
2. **Geocoding:** Run pipeline per [docs/data/geocoding-pipeline.md](docs/data/geocoding-pipeline.md).
3. **Import:** Execute seeding runbook per [docs/data/seeding-runbook.md](docs/data/seeding-runbook.md).

### Phase 2 — Core Map
1. Initialize Next.js 14 (App Router) + Tailwind CSS + shadcn/ui + TypeScript.
2. Integrate Mapbox GL JS with Supercluster clustering.
3. Build city search and status multi-select filter.
4. Validate map performance against §5 targets on full dataset.

### Phase 3 — CRM Logic
1. Build Pharmacy Detail slide-over (shadcn `Sheet`).
2. Implement status transition mutations with validation, auto-logging, and audit stamp.
3. Build interaction log entry creation (manual) and history view.
4. Implement Supabase Auth: email/password login, session management, RLS enforcement.

### Phase 4 — Quality & Launch Readiness
1. Write critical-path tests: data import, auth flow, status transitions, map filter/search.
2. Set up observability (error tracking + basic performance metrics).
3. Run security checklist per [docs/security/security-baseline.md](docs/security/security-baseline.md).
4. Complete staging smoke test and launch runbook.

### Phase 5 — Post-MVP Expansion *(Extension Boundary — Not in MVP Scope)*

> These features require no core CRM refactor. They are additive only. Integration seams and boundary contracts are in [docs/architecture/overview.md](docs/architecture/overview.md).

1. **Detrack Integration:** Live driver GPS overlay. *Boundary: new `drivers` table + Detrack webhook adapter. Zero changes to `pharmacies` table or map core.*
2. **Onboarding Portals:** Public-facing forms for new Pharmacies and Drivers. *Boundary: separate Next.js route group + new `onboarding_submissions` table.*
3. **Vulnerable Sector Check (VSC):** Document upload and tracking for driver compliance. *Boundary: extends `drivers` table only.*
4. **Multi-Role RBAC:** Add `sales_rep` and `ops_manager` roles. *Boundary: new Supabase roles + updated RLS policies. No schema migrations.*

---

## 10. Key Documentation Index

| Document | Purpose |
| :--- | :--- |
| [docs/product/glossary.md](docs/product/glossary.md) | Canonical business term definitions |
| [docs/product/scope-mvp.md](docs/product/scope-mvp.md) | In-scope vs. out-of-scope boundaries |
| [docs/product/user-roles-permissions.md](docs/product/user-roles-permissions.md) | Role permissions matrix |
| [docs/product/workflows.md](docs/product/workflows.md) | Lifecycle state machine and transitions |
| [docs/data/csv-contract.md](docs/data/csv-contract.md) | CSV import validation contract |
| [docs/data/geocoding-pipeline.md](docs/data/geocoding-pipeline.md) | Geocoding process and fallback strategy |
| [docs/data/seeding-runbook.md](docs/data/seeding-runbook.md) | Repeatable import runbook |
| [docs/data/schema.md](docs/data/schema.md) | Full schema DDL, indexes, migrations |
| [docs/architecture/overview.md](docs/architecture/overview.md) | System component map and data flow |
| [docs/architecture/map-performance.md](docs/architecture/map-performance.md) | Map clustering and query strategy |
| [docs/architecture/api-contracts.md](docs/architecture/api-contracts.md) | Query/mutation semantics and error model |
| [docs/architecture/adr/0001-status-taxonomy.md](docs/architecture/adr/0001-status-taxonomy.md) | ADR: canonical status decision |
| [docs/security/security-baseline.md](docs/security/security-baseline.md) | MVP security controls |
| [docs/security/rbac-rls.md](docs/security/rbac-rls.md) | RLS policies and access model |
| [docs/security/audit-logging.md](docs/security/audit-logging.md) | Audit event catalog and retention |
| [docs/ops/environments-deployments.md](docs/ops/environments-deployments.md) | Environment promotion and deploy flow |
| [docs/ops/observability.md](docs/ops/observability.md) | Metrics, logging, and alerting |
| [docs/ops/incident-response.md](docs/ops/incident-response.md) | Incident handling and rollback |
| [docs/delivery/roadmap-phases.md](docs/delivery/roadmap-phases.md) | Phase milestone dependency map |
| [docs/delivery/acceptance-criteria.md](docs/delivery/acceptance-criteria.md) | Phase-level definition of done |
| [AGENTS.md](AGENTS.md) | Agent workflow and execution guardrails |