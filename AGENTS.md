# AGENTS.md — STROX CRM Agent Execution Guidelines

This file governs how AI coding agents interact with this repository. **All agents must read and follow these guidelines before making any change.**

---

## 1. Project Context

STROX CRM is a pharmacy sales pipeline management system for a medical logistics company. It visualizes ~6,500 Ontario pharmacies on a map and manages their pipeline status for a sales/ops team.

**Tech Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Mapbox GL JS · Supabase (PostgreSQL + Auth + RLS) · TanStack Query v5

**Always read these docs before any implementation task:**

| Priority | Document | Why |
| :--- | :--- | :--- |
| 1 | `prd.md` | Source of truth for all requirements |
| 2 | `docs/product/glossary.md` | Canonical terms — prevents status drift |
| 3 | `docs/data/schema.md` | DB structure, enums, migration rules |
| 4 | `docs/architecture/overview.md` | System boundaries, extension seams |
| 5 | `docs/security/rbac-rls.md` | Access control model |

---

## 2. Non-Negotiable Constraints

### Status Taxonomy
The canonical status enum is: **`prospect` | `contacted` | `onboarding` | `client` | `inactive`**

**Never** use these as system state values: `lead`, `partner`, `active`, `pending`, `active_client`, or any other variant. Map colors are presentation-only.

### Role Model
MVP has a single `admin` role. Do not implement multi-role logic unless explicitly tasked and the post-MVP expansion docs have been updated first.

### Interaction Logs
Every interaction log entry must capture all four fields: `author` (admin username), `timestamp` (system-set UTC), `type` (enum), `body` (text). Never reduce this to a single freeform notes blob.

Every status change must automatically create an `interaction_log` entry of `type = status_change`.

### Environments
Three environments only: `local`, `staging`, `production`. Never mix configs across environments. Never promote to production without a passing staging validation.

### Map Architecture
Use Mapbox GL JS + Supercluster. Do not swap mapping libraries without a new ADR. Always use viewport-driven data fetching — never load all records in one call.

---

## 3. Task Intake Format

When assigned a task, begin your response with this header:

```
## Task: [Short task title]
**Phase:** [Phase 0–5 from prd.md §9]
**Files affected:** [list all files to be changed]
**Depends on:** [tasks, docs, or migrations that must exist first]
**Definition of done:** [clear, testable, specific statement]
```

---

## 4. Definition of Done

A task is **complete** when ALL of the following are true:

- [ ] Code matches the requirement in `prd.md` and relevant docs.
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] All DB queries operate within active RLS policies — no bypasses.
- [ ] Canonical status values used everywhere — no synonyms.
- [ ] Interaction logs always capture: `author`, `type`, `body`, system `timestamp`.
- [ ] Status changes auto-create an `interaction_log` entry.
- [ ] No secrets or PII in code, comments, logs, or error messages.
- [ ] Naming follows conventions in §10.
- [ ] New migrations follow naming convention in `docs/data/schema.md`.
- [ ] Affected docs updated if behavior, schema, or API changed.

---

## 5. Pre-Schema-Change Checklist

Before any DB migration:

- [ ] Migration file created with correct naming convention (`YYYYMMDD_NNN_description.sql`).
- [ ] Migration is reversible (DOWN migration included or reason for irreversibility documented).
- [ ] RLS policies updated to cover new tables or columns.
- [ ] `docs/data/schema.md` updated.
- [ ] `prd.md §8` schema section updated if user-visible.
- [ ] Seed scripts and test fixtures updated if affected.
- [ ] No existing enum values removed or renamed (additive only in MVP).

---

## 6. Pre-Security-Change Checklist

Before any auth, RLS, or data-handling change:

- [ ] Change reviewed against `docs/security/security-baseline.md`.
- [ ] RLS policies enforced — no auth bypass introduced.
- [ ] PII not written to logs, error messages, or external tracking services.
- [ ] Secrets remain server-side in `.env.local` or secure vault only.
- [ ] If a new auditable event is introduced: `docs/security/audit-logging.md` updated.
- [ ] No public sign-up endpoint added (MVP is invite-only via Supabase dashboard).

---

## 7. Forbidden Actions

Agents must **never**:

| Action | Reason |
| :--- | :--- |
| Disable RLS on any table | Exposes all pharmacy data without auth |
| Use Supabase service role key in frontend code | Bypasses all security |
| Commit `.env*` files with real secrets | Credential exposure |
| Create a public sign-up endpoint | MVP is invite-only |
| Add a new status value without updating enum + glossary + workflows + prd.md | Causes system-wide drift |
| Bypass TypeScript strict mode | Type safety is a core quality gate |
| Delete or modify existing migration files | Breaks audit trail and reproducibility |
| Force-push to `main` or `staging` | Destructive and unreviewed |
| Load all 6,500+ records in a single browser request | Map performance regression |
| Add a dependency without documenting it in README.md | Undiscoverable tech debt |

---

## 8. Map and Performance Constraints

- Use viewport-driven data fetching: load pharmacy pins only within the current map bounds + a small buffer.
- Supercluster must handle zoom levels 5–17 without marker duplication or visual degradation.
- Never fetch all 6,500+ records in a single round trip to the browser.
- Initial map load must remain under 3 seconds on standard broadband with the full dataset.
- Refer to `docs/architecture/map-performance.md` for the query strategy and all performance targets.

---

## 9. Post-MVP Expansion Guidelines

Features in `prd.md §9 Phase 5` are **not in scope for MVP**.

When implementing a post-MVP feature:

1. Read extension boundary notes in `docs/architecture/overview.md` before touching any existing tables.
2. Prefer **additive changes**: new tables, new route groups, new components.
3. Never alter `pharmacies` or `interaction_logs` table structure for post-MVP features without a new ADR.
4. Create a new ADR in `docs/architecture/adr/` for any significant architectural decision.
5. Update `CHANGELOG.md` with the feature release notes.
6. Update `docs/product/scope-mvp.md` to reflect the scope boundary change.

---

## 10. File Naming Conventions

| Type | Convention | Example |
| :--- | :--- | :--- |
| React components | PascalCase | `PharmacyDetailPanel.tsx` |
| React hooks | camelCase prefixed `use` | `usePharmacyMutations.ts` |
| Utility functions | camelCase | `formatPharmacyStatus.ts` |
| DB migration files | `YYYYMMDD_NNN_description.sql` | `20260421_001_add_interaction_logs.sql` |
| Next.js API routes | kebab-case folder + `route.ts` | `app/api/pharmacy-status/route.ts` |
| Docs / markdown | kebab-case | `geocoding-pipeline.md` |
| Environment files | `.env.local`, `.env.staging`, `.env.production` | Never committed to git |

---

## 11. PR and Commit Standards

See `CONTRIBUTING.md` for full guidelines. Minimum requirements:

- Commit messages follow Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, `perf:`.
- Every PR includes a description of what changed and why.
- Schema-changing PRs must include the migration file.
- Security-relevant PRs must pass the checklist in §6 above.
- PRs that change user-facing behavior must include doc updates in `docs/`.

---

## 12. Escalation

If a task requires a decision that conflicts with these guidelines (e.g., a new status value, a new role, a third-party integration), **stop and document the conflict** before proceeding. Do not work around constraints silently. Create a draft ADR and flag it for human review.
