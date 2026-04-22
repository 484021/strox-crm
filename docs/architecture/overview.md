# Architecture Overview — STROX CRM

> System component boundaries, data flow, and extension seams for post-MVP features. Read this before adding any new component or integration.

---

## System Context

```
┌─────────────────────────────────────────────────────────────────┐
│  Admin Browser                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Next.js 14 App Router (TypeScript)                      │   │
│  │                                                          │   │
│  │  ┌─────────────────┐   ┌──────────────────────────────┐ │   │
│  │  │  Map View        │   │  Pharmacy Detail Slide-over  │ │   │
│  │  │  ─────────────── │   │  ──────────────────────────  │ │   │
│  │  │  Mapbox GL JS    │   │  Status transitions          │ │   │
│  │  │  Supercluster    │   │  Interaction log creation    │ │   │
│  │  │  City search     │   │  Log history view            │ │   │
│  │  │  Status filter   │   └──────────────────────────────┘ │   │
│  │  └─────────────────┘                                      │   │
│  │                                                          │   │
│  │  TanStack Query v5 ─── Cache layer ─── Supabase JS       │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────────────────────────────┬──────────────────────────────┘
                                   │ HTTPS
                     ┌─────────────▼──────────────┐
                     │  Supabase                   │
                     │  ─────────────────────────  │
                     │  PostgreSQL                 │
                     │    pharmacies               │
                     │    interaction_logs         │
                     │  Row-Level Security (RLS)   │
                     │  Supabase Auth              │
                     └─────────────────────────────┘
```

---

## Component Responsibilities

### Map View (`MapView.tsx`)
- Renders the Mapbox GL JS map with Ontario bounding box as default.
- Fetches pharmacy data via TanStack Query (viewport-driven — bounds + buffer).
- Passes data to Supercluster for clustering.
- Renders color-coded markers by `pharmacy_status`.
- Handles city search (pan to city) and status filter (show/hide by status).
- On marker click: opens the Pharmacy Detail slide-over.

**Does not:** Mutate data, manage auth state, or know about interaction logs.

### Pharmacy Detail Slide-over (`PharmacyDetailPanel.tsx`)
- Displays full pharmacy record: accreditation, address, phone, fax, current status.
- Displays interaction log history (newest-first, paginated).
- Provides manual log entry form (type + body).
- Provides status transition dropdown (valid next states only).
- On status change: calls mutation, auto-log is created server-side.
- On log entry submit: calls insert mutation.

**Does not:** Manage map state, clustering, or geocoding.

### Data Layer (`lib/supabase.ts`, `hooks/`)
- Supabase JS client configured per environment.
- TanStack Query hooks:
  - `usePharmacies(bounds)` — fetches pharmacies within viewport bounds.
  - `usePharmacyDetail(id)` — fetches single pharmacy with logs.
  - `useUpdatePharmacyStatus()` — mutation with server-side transition validation.
  - `useCreateInteractionLog()` — insert mutation.

### Auth Layer (`middleware.ts`, `app/(auth)/`)
- Next.js middleware protects all routes — redirects unauthenticated users to `/login`.
- Supabase Auth manages sessions (email/password, 8-hour sliding window).
- JWT role claim checked by RLS policies server-side.

---

## Data Flow: Status Update

```
Admin clicks status change
        │
        ▼
PharmacyDetailPanel sends PATCH to Supabase
        │
        ▼
Supabase RLS verifies auth.jwt().role = 'admin'
        │
        ▼
Server-side function validates transition is allowed
        │
   ┌────┴─────┐
   │          │
allowed   disallowed
   │          │
   ▼          ▼
UPDATE      Return
pharmacies  error 422
status      (invalid transition)
   │
   ▼
INSERT interaction_logs
(type = 'status_change', body = 'old → new')
   │
   ▼
TanStack Query cache invalidated
   │
   ▼
UI updates marker color + status badge
```

---

## Extension Boundaries (Post-MVP)

These are the defined seams where post-MVP features attach **without modifying the core CRM**.

### Detrack Driver GPS Overlay
- **Boundary:** New `drivers` table. New Supabase Edge Function as Detrack webhook receiver. New map layer component (`DriverLayer.tsx`) added to `MapView.tsx` as an optional layer toggle.
- **Core CRM impact:** Zero. No changes to `pharmacies`, `interaction_logs`, `MapView.tsx` core logic, or `PharmacyDetailPanel.tsx`.
- **New:** `drivers` table, `DriverLayer.tsx`, `useDriverLocations.ts`, Detrack webhook route.

### Onboarding Portals (Pharmacy + Driver)
- **Boundary:** New Next.js route group `app/(onboarding)/`. New `onboarding_submissions` table. Public (unauthenticated) access only to onboarding routes — protected CRM routes unchanged.
- **Core CRM impact:** Zero. No RLS changes to existing tables.
- **New:** `onboarding_submissions` table, `app/(onboarding)/` routes, public form components.

### Vulnerable Sector Check (VSC)
- **Boundary:** Extends `drivers` table only (add `vsc_status`, `vsc_document_url` columns). New `VscDocumentUpload.tsx` component in driver management UI.
- **Core CRM impact:** Zero. No changes to pharmacy-related tables.

### Multi-Role RBAC
- **Boundary:** Add `sales_rep` and `ops_manager` Supabase Auth roles. Add new RLS policies for those roles. Update `PharmacyDetailPanel.tsx` to conditionally hide mutation controls based on role.
- **Core CRM impact:** Minimal. RLS policy additions only — no schema changes. UI needs role-aware conditionals.

---

## Technology Decisions

See ADRs in `docs/architecture/adr/` for rationale on key decisions:

| Decision | ADR |
| :--- | :--- |
| Canonical status taxonomy | [adr/0001-status-taxonomy.md](adr/0001-status-taxonomy.md) |
| *(Mapbox vs Leaflet — if questioned)* | Create `adr/0002-mapbox-selection.md` |
| *(Supabase vs custom backend — if questioned)* | Create `adr/0003-supabase-selection.md` |
