# Environments & Deployments — STROX CRM

> Three-environment model, environment configuration, promotion rules, and rollback procedures.

---

## Environment Overview

| Environment | Purpose | Supabase Project | Branch | URL |
| :--- | :--- | :--- | :--- | :--- |
| **Local** | Active development | Dev Supabase project (or `supabase start` Docker) | `dev` / `feature/*` | `localhost:3000` |
| **Staging** | Pre-release validation | Staging Supabase project | `staging` | `staging.strox-crm.vercel.app` (or equivalent) |
| **Production** | Live system | Production Supabase project | `main` | `crm.strox.ca` (or equivalent) |

---

## Environment Configuration

### Required Environment Variables

```bash
# .env.example — commit this file (no real values)

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>   # scripts only — never in browser bundle

# Mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=<mapbox-public-token>

# Geocoding (server-side scripts only)
GEOCODING_API_KEY=<geocoding-provider-key>

# App
NEXT_PUBLIC_APP_ENV=local   # local | staging | production
```

**Per-environment:** Each environment uses separate Supabase project credentials. Never share keys across environments.

**Secrets in hosting platform:** Staging and production variables are set in the hosting platform (e.g., Vercel environment variables) — never stored in files.

---

## Promotion Flow

```
feature/* ──► dev ──► staging ──► main (production)
```

### Local → Staging

1. Create PR from `feature/*` or `dev` to `staging`.
2. CI must pass: TypeScript check + lint.
3. At least 1 reviewer approval.
4. Squash merge.
5. Staging deploy triggers automatically on merge.
6. **Manual smoke test required** after staging deploy (see Smoke Test Checklist below).

### Staging → Production

1. Create PR from `staging` to `main`.
2. CI must pass.
3. **Tech lead review and explicit approval required.**
4. Confirm staging smoke test passed and no blocking issues.
5. Merge (prefer merge commit for release traceability).
6. Production deploy triggers automatically on merge.
7. Run production smoke test immediately after deploy.
8. Update `CHANGELOG.md` with the release entry.

---

## Smoke Test Checklist

Run after every staging and production deploy:

- [ ] App loads without errors.
- [ ] Login page accepts valid admin credentials.
- [ ] Invalid login credentials are rejected.
- [ ] Map loads and displays pharmacy markers.
- [ ] Status filter shows/hides markers correctly.
- [ ] City search navigates the map to the searched city.
- [ ] Click a pharmacy marker — detail panel opens.
- [ ] Interaction log history loads in the panel.
- [ ] Create a manual log entry (type: `note`) — entry appears in history.
- [ ] Change pharmacy status (forward transition) — auto log entry appears.
- [ ] Invalid status transition is rejected (attempt e.g., `prospect` → `client`).
- [ ] Log out — redirected to login page.
- [ ] Access protected route while logged out — redirected to login.

---

## Database Migrations

### Applying Migrations

```bash
# Apply to local
supabase db push

# Apply to staging or production
supabase db push --db-url <env-db-url>
```

**Rule:** Migrations are always applied to staging first and smoke-tested before applying to production.

**Never:** Manually edit production database tables or schema outside of a migration file.

### Migration Checklist Before Production Apply

- [ ] Migration tested successfully on local.
- [ ] Migration applied to staging and smoke test passed.
- [ ] Manual Supabase backup taken for production project.
- [ ] Rollback plan documented (see below).
- [ ] Tech lead sign-off.

---

## Rollback Procedures

### Application Rollback (Fast — < 5 minutes)

1. Identify the last stable commit on `main`.
2. In the hosting platform (Vercel), redeploy the previous deployment instantly.
3. Verify rollback via smoke test.
4. Raise a post-mortem issue.

### Database Rollback

**Preferred (additive changes):** Most schema changes in MVP are additive (new columns, new indexes). Rollback is dropping the addition — typically safe.

```sql
-- Example: rollback adding a column
ALTER TABLE pharmacies DROP COLUMN IF EXISTS <new_column>;
```

**For destructive changes:** Restore from Supabase backup:

1. Go to Supabase dashboard → Database → Backups.
2. Select the backup from before the problematic migration.
3. Restore to a **new** Supabase project first — verify data integrity.
4. If data is intact, swap connection strings in the hosting platform environment variables.
5. Re-apply application rollback to point to the restored project.

> **Never restore directly over production without verifying the backup first.**

---

## CI Pipeline (Minimum MVP Gates)

Each PR triggers:
1. `npx tsc --noEmit` — TypeScript type check.
2. `npm run lint` — ESLint.

Post-MVP additions:
- Unit and integration test suite.
- `npm audit --audit-level=high` — dependency vulnerability scan.

---

## Hosting Platform (Recommended: Vercel)

| Setting | Value |
| :--- | :--- |
| Framework | Next.js |
| Build command | `npm run build` |
| Output directory | `.next` |
| Root directory | `/` (repo root) |
| Branch → Environment | `staging` → Preview, `main` → Production |
| Environment variables | Set per-environment in Vercel dashboard |
