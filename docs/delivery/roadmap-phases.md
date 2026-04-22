# Roadmap — STROX CRM MVP

> Phase-by-phase implementation plan with dependencies, milestones, and gates.

---

## Phase Dependency Map

```
Phase 0 (Foundations)
    │
    ├──► Phase 1 (Data Pipeline)
    │         │
    │         ▼
    └──► Phase 2 (Core Map) ◄─── requires Phase 1 data in Supabase
              │
              ▼
         Phase 3 (CRM Logic) ◄─── requires Phase 2 map + Phase 1 auth schema
              │
              ▼
         Phase 4 (Quality & Launch)
              │
              ▼
         Phase 5 (Post-MVP) ◄─── not in MVP scope
```

---

## Phase 0 — Foundations *(Pre-Development)*

**Goal:** All environment and tooling decisions finalized before a single line of app code is written.

| Task | Owner | Blocker? |
| :--- | :--- | :--- |
| Create three Supabase projects: dev, staging, production | DevOps/Admin | Yes |
| Obtain Mapbox API token (with appropriate plan for usage) | Admin | Yes |
| Obtain geocoding provider API key + confirm rate limits and quota | Admin | Yes |
| Set up `dev`, `staging`, `main` branches with branch protection rules | Admin | Yes |
| Configure `.env.example` with all required variable names (no values) | Dev | Yes |
| Review and approve `prd.md` and all `docs/` files | Product/Tech Lead | Yes |
| Confirm OCP `OCPSearch.csv` file is available and accessible | Admin | Yes |

**Gate:** All tasks complete + all keys secured in vault before Phase 1 or 2 begins.

---

## Phase 1 — Data Pipeline

**Goal:** Full pharmacy dataset imported into Supabase with ≥ 95% geocode resolution.

| Task | Depends On | Output |
| :--- | :--- | :--- |
| Validate `OCPSearch.csv` against [docs/data/csv-contract.md](../data/csv-contract.md) | Phase 0 complete | Validation report |
| Write and test normalization/sanitization script | CSV contract | Clean CSV |
| Run geocoding pipeline per [docs/data/geocoding-pipeline.md](../data/geocoding-pipeline.md) | Clean CSV + API key | Geocoded CSV |
| Export unresolved geocodes for manual review | Geocoding pass | `geocode-failures.csv` |
| Write idempotent upsert seed script | Geocoded CSV | `seed.ts` or SQL script |
| Run seeding runbook on dev Supabase | Seed script | Populated dev DB |
| Generate import report | Seeding complete | Report: totals, failures, flags |
| Manual review and correction of geocode failures (best effort) | `geocode-failures.csv` | Updated records |

**Gate:** Dev DB has ≥ 95% of pharmacies with valid coordinates. Import report shows zero silent failures.

---

## Phase 2 — Core Map

**Goal:** Interactive Ontario map with all pharmacies clustered, filterable, and searchable.

| Task | Depends On | Output |
| :--- | :--- | :--- |
| Initialize Next.js 14 + Tailwind CSS + shadcn/ui + TypeScript | Phase 0 | Project scaffold |
| Configure Supabase JS client for local + staging environments | Phase 0 | `lib/supabase.ts` |
| Build Mapbox GL JS base map component (Ontario bounding box) | Scaffold | `MapView.tsx` |
| Implement viewport-driven pharmacy data fetching (TanStack Query) | Supabase client | `usePharmacies.ts` |
| Implement Supercluster clustering layer | Pharmacy data | Clustered markers |
| Implement color-coded markers by `pharmacy_status` | Cluster layer | Status-colored pins |
| Build city geographical search bar (jump to city) | Map base | `CitySearch.tsx` |
| Build status multi-select filter | Map + data | `StatusFilter.tsx` |
| Performance validation: map meets §5 targets on full dataset | All map tasks | Performance pass |

**Gate:** Map renders all ~6,582 pharmacies within performance targets. Filters and search work correctly.

---

## Phase 3 — CRM Logic

**Goal:** Full pharmacy detail panel, status transitions, interaction logs, and auth.

| Task | Depends On | Output |
| :--- | :--- | :--- |
| Build Pharmacy Detail slide-over (shadcn `Sheet`) | Phase 2 map | `PharmacyDetailPanel.tsx` |
| Display interaction log history (newest-first, paginated) | Detail panel | Log history view |
| Build manual interaction log entry form | Detail panel | Log entry form |
| Implement status transition dropdown (valid transitions only) | Workflows doc | Status selector |
| Implement server-side status transition validation | Status selector | Supabase function or API route |
| Implement automatic `status_change` log entry on transition | Validation | Auto-log trigger |
| Implement Supabase Auth: login page, session management | Phase 0 Supabase | `LoginPage.tsx` |
| Implement RLS policies on `pharmacies` and `interaction_logs` | Auth | Supabase RLS config |
| Protect all routes: redirect unauthenticated users to login | RLS + auth | Route middleware |
| E2E smoke test: login → find pharmacy → update status → verify log | All Phase 3 tasks | Manual test pass |

**Gate:** Auth, RLS, status transitions, and interaction logs all work end-to-end. All RLS policies active.

---

## Phase 4 — Quality & Launch Readiness

**Goal:** Production-safe, observable, tested system ready for go-live.

| Task | Depends On | Output |
| :--- | :--- | :--- |
| Write tests: CSV import edge cases | Phase 1 | Test suite |
| Write tests: status transition validation (allowed + disallowed paths) | Phase 3 | Test suite |
| Write tests: auth flow (login, session expiry, RLS enforcement) | Phase 3 | Test suite |
| Write tests: map filter/search correctness | Phase 2 | Test suite |
| Set up error tracking (Sentry or Vercel) | Phase 3 | Error reporting |
| Set up Supabase query performance monitoring | Phase 3 | DB monitoring |
| Run security checklist per [docs/security/security-baseline.md](../security/security-baseline.md) | Phase 3 | Checklist sign-off |
| Run full seeding pipeline on staging Supabase | Phase 1 scripts | Staging DB populated |
| Deploy to staging and run smoke test | All Phase 2+3 | Staging pass |
| Address all blocking issues from staging smoke test | Smoke test | Fixes deployed |
| Write launch runbook | All above | `docs/ops/environments-deployments.md` section |
| Deploy to production | Staging pass + sign-off | Production live |

**Gate:** All tests pass, security checklist signed off, staging smoke test clean, production deploy successful.

---

## Phase 5 — Post-MVP Expansion *(Out of MVP Scope)*

See `prd.md §9 Phase 5` and [docs/architecture/overview.md](../architecture/overview.md) for extension boundaries.

| Feature | Estimated Complexity | Extension Boundary |
| :--- | :--- | :--- |
| Detrack GPS driver overlay | Medium | New `drivers` table + webhook adapter |
| Public pharmacy/driver onboarding portals | Medium-High | New route group + `onboarding_submissions` table |
| Vulnerable Sector Check (VSC) document tracking | Low-Medium | Extends `drivers` table |
| Multi-role RBAC | Medium | New Supabase roles + RLS updates |
| MFA enforcement | Low | Supabase Auth config only |
