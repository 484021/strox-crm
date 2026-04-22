# Acceptance Criteria — STROX CRM MVP

> Phase-level definition of done. A phase is complete only when every criterion below it is met and verified.

---

## Phase 0 — Foundations

- [ ] Three Supabase projects exist and are accessible: dev, staging, production.
- [ ] Mapbox API token provisioned and stored in secret vault.
- [ ] Geocoding provider API key provisioned with confirmed quota for ~6,500 records.
- [ ] `.env.example` exists with all required variable names documented (no real values).
- [ ] `dev`, `staging`, `main` branches created with protection rules (no direct push to `staging` or `main`).
- [ ] `prd.md` and all `docs/` files reviewed and approved by product/tech lead.
- [ ] `OCPSearch.csv` confirmed available and accessible to the development team.

---

## Phase 1 — Data Pipeline

- [ ] `OCPSearch.csv` validation report generated with zero unhandled schema violations.
- [ ] Sanitization script handles: blank rows, duplicate accreditation numbers, inconsistent casing, missing city/postal fields.
- [ ] Geocoding script runs to completion with a ≥ 95% coordinate resolution rate.
- [ ] Geocoding is idempotent: re-running the script does not re-geocode already-resolved records.
- [ ] `geocode-failures.csv` exported for all unresolved records (zero silent failures).
- [ ] Seed script is idempotent: running it twice does not create duplicate records (upsert on `accreditation_number`).
- [ ] Dev Supabase has all ~6,582 pharmacies loaded with `status = 'prospect'` default.
- [ ] Import report shows exact totals: imported, skipped (duplicates), failed validation, unresolved geocodes.
- [ ] No records with NULL `accreditation_number` in the database.

---

## Phase 2 — Core Map

- [ ] Map loads Ontario bounding box as default view.
- [ ] All pharmacies with valid coordinates appear as markers.
- [ ] Supercluster clusters render correctly at zoom levels 5–17 with no duplicate markers.
- [ ] Markers are color-coded correctly by canonical `pharmacy_status` value (see `prd.md §3`).
- [ ] City search successfully jumps the map viewport to entered city.
- [ ] Status multi-select filter correctly shows/hides markers; selecting no filters shows all markers.
- [ ] Empty state handled gracefully (no markers in viewport, no search results).
- [ ] Map initial load time < 3 seconds on standard broadband with full dataset.
- [ ] Viewport pan/zoom re-render < 200 ms.
- [ ] Status/filter change reflected in UI < 500 ms.
- [ ] No single fetch loads all 6,500+ records at once (viewport-driven only).

---

## Phase 3 — CRM Logic

- [ ] Clicking a pharmacy marker opens the Pharmacy Detail slide-over.
- [ ] Slide-over displays: accreditation number, address, phone, fax, current status, interaction log history.
- [ ] Interaction log history displays newest entries first, paginated.
- [ ] Manual log entry form accepts: type (`call`, `email`, `visit`, `note`) and body (max 2,000 chars).
- [ ] Submitted log entries appear immediately in the history view.
- [ ] `status_change` type is not selectable by users — reserved for system entries only.
- [ ] Status dropdown shows only **valid next transitions** for the current status (invalid options hidden).
- [ ] Status transition is rejected server-side for disallowed paths (e.g., `prospect` → `client`).
- [ ] Every status change automatically creates a `status_change` interaction log entry.
- [ ] Interaction log entries have system-set `created_at` timestamps — not user-editable.
- [ ] Login page accepts email + password and creates a session.
- [ ] Unauthenticated users are redirected to login on all protected routes.
- [ ] RLS policies active: Supabase returns 0 rows on all tables for unauthenticated queries.
- [ ] Session expires after 8 hours of inactivity; user is redirected to login.
- [ ] Pharmacy detail panel data loads < 1 second after marker click.

---

## Phase 4 — Quality & Launch Readiness

**Tests**
- [ ] CSV import tests pass: valid rows, duplicate rows, missing fields, invalid postal codes.
- [ ] Status transition tests pass: all allowed transitions succeed, all disallowed transitions return error.
- [ ] Auth tests pass: successful login, failed login, session expiry, RLS enforcement.
- [ ] Map filter tests pass: single status filter, multi-status filter, city search, empty state.

**Observability**
- [ ] Error tracking active in staging and production (unhandled errors are captured and alerted).
- [ ] Supabase slow query monitoring configured.

**Security**
- [ ] All items in [docs/security/security-baseline.md](../security/security-baseline.md) checklist verified as pass or documented as accepted risk.
- [ ] No Supabase service role key present in any frontend code or git history.
- [ ] RLS active on all tables — verified with an unauthenticated Supabase query attempt.
- [ ] No PII in application logs, error tracking payloads, or git history.

**Staging Validation**
- [ ] Full data pipeline run successfully on staging Supabase.
- [ ] Staging smoke test completed: login → map load → filter → open pharmacy → update status → verify log entry.
- [ ] No blocking issues from smoke test outstanding at launch.

**Launch**
- [ ] Launch runbook documented in [docs/ops/environments-deployments.md](../ops/environments-deployments.md).
- [ ] Rollback plan tested on staging.
- [ ] Production deployment successful.
- [ ] Post-deploy smoke test on production passes.

---

## Traceability: PRD Requirements → Acceptance Criteria

| PRD Section | Acceptance Criteria Phase |
| :--- | :--- |
| §3A Map visualization | Phase 2 |
| §3A Clustering | Phase 2 |
| §3A Color-coded markers | Phase 2 |
| §3A City search | Phase 2 |
| §3A Status filter | Phase 2 |
| §3B Pharmacy detail panel | Phase 3 |
| §3B Status workflow | Phase 3 |
| §3B Interaction logs | Phase 3 |
| §3C CSV import | Phase 1 |
| §3C Geocoding | Phase 1 |
| §5 Non-functional targets | Phase 2 + Phase 3 (perf) |
| §6 Authentication + RLS | Phase 3 |
| §8 Phase 0 readiness | Phase 0 |
| Security baseline | Phase 4 |
| Post-MVP extension boundaries | Architecture docs (non-functional) |
