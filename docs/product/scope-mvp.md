# MVP Scope — STROX CRM

> This document defines what is and is not included in the MVP release. Ambiguous requests must be evaluated against this boundary before implementation begins.

---

## In Scope (MVP)

### Map
- [ ] Ontario-wide visualization of all ~6,582 OCP pharmacies.
- [ ] Supercluster-based marker clustering at all zoom levels (5–17).
- [ ] Color-coded markers by `pharmacy_status` enum.
- [ ] Geographical city search (jump to city on map).
- [ ] Status multi-select filter (show/hide markers by one or more statuses).

### CRM
- [ ] Pharmacy Detail slide-over panel (accreditation number, address, phone, fax, status, interaction logs).
- [ ] Status transitions following allowed paths in `prd.md §3`.
- [ ] Manual interaction log entry creation (type + body).
- [ ] Automatic `status_change` log entry on every status transition.
- [ ] Interaction log history view (newest-first, paginated).

### Data
- [ ] One-time import and sanitization of `OCPSearch.csv`.
- [ ] Geocoding pipeline to convert addresses to lat/long.
- [ ] Manual-review export for unresolved geocodes.
- [ ] Idempotent re-seeding script (safe to re-run without duplicates).

### Authentication & Access
- [ ] Supabase Auth: email + password login.
- [ ] Single `admin` role — full read/write access.
- [ ] Invite-only account creation (no public sign-up).
- [ ] 8-hour sliding session with re-auth on expiry.
- [ ] RLS policies enforcing admin-only data access.

### Observability
- [ ] Basic error tracking (e.g., Sentry or Vercel error logs).
- [ ] Supabase query performance monitoring.

---

## Out of Scope (MVP — Post-MVP Only)

> These items have defined extension boundaries but are **not implemented in MVP**.

| Feature | Post-MVP Phase | Extension Boundary Note |
| :--- | :--- | :--- |
| Detrack driver GPS overlay | Phase 5 | New `drivers` table + webhook adapter |
| Public onboarding portal for pharmacies | Phase 5 | Separate route group + `onboarding_submissions` table |
| Driver onboarding portal | Phase 5 | Extends `drivers` table |
| Vulnerable Sector Check (VSC) document upload | Phase 5 | Extends `drivers` table |
| Multi-role RBAC (`sales_rep`, `ops_manager`) | Phase 5 | New Supabase roles + updated RLS |
| MFA enforcement | Phase 5 | Supabase Auth config change only |
| Analytics / reporting dashboards | Post-Phase 5 | No boundary defined yet |
| Bulk status updates | Post-Phase 5 | No boundary defined yet |
| API integrations with pharmacy software | Post-Phase 5 | No boundary defined yet |
| Mobile application | Post-Phase 5 | No boundary defined yet |

---

## MVP Release Criteria

The MVP is releasable when:

1. All in-scope items above are implemented and pass their acceptance criteria in [docs/delivery/acceptance-criteria.md](../delivery/acceptance-criteria.md).
2. The full OCP dataset is loaded and geocoded to ≥ 95% coordinate resolution.
3. Map renders all ~6,582 pharmacies within performance targets (§5 of `prd.md`).
4. Admin auth flow is functional: login, session expiry, RLS enforcement.
5. Security checklist in [docs/security/security-baseline.md](../security/security-baseline.md) passes.
6. Staging smoke test completed with no blocking issues.
