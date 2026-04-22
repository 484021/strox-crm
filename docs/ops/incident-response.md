# Incident Response — STROX CRM

> Step-by-step response procedures for production incidents. Read this before making any emergency changes to the system.

---

## Incident Severity Levels

| Severity | Definition | Response Time | Example |
| :--- | :--- | :--- | :--- |
| **P1 — Critical** | Production fully down or data at risk | Immediate (< 15 min) | App returns 500 for all users; RLS disabled accidentally |
| **P2 — High** | Core feature broken for all users | < 1 hour | Map won't load; login fails; status mutations failing |
| **P3 — Medium** | Feature degraded or broken for some users | < 4 hours | Slow queries; filter not working for one status |
| **P4 — Low** | Minor bug; cosmetic issue | Next sprint | Wrong color for one status marker |

---

## Incident Response Procedure

### Step 1 — Detect

Sources:
- Uptime monitor alert.
- Sentry error spike alert.
- User report.
- Supabase dashboard slow query / connection alert.

### Step 2 — Assess

Answer these questions before acting:
1. What is the user impact? (All users? One user? Data at risk?)
2. What changed recently? (Last deploy? Migration? Config change?)
3. Is it the app, the database, or the hosting platform?

Check:
- Hosting platform (Vercel) deploy logs — any failed build or deploy?
- Supabase dashboard — project status, connection health, recent slow queries.
- Sentry — recent error events and stack traces.
- Auth logs — any auth configuration changes?

### Step 3 — Communicate

For P1/P2: Immediately notify the tech lead and any active admin users.

### Step 4 — Contain

If the cause is clear and the fix is known:
- **App bug:** Rollback to previous deployment in hosting platform (< 5 min — see [docs/ops/environments-deployments.md](environments-deployments.md)).
- **Bad migration:** Follow database rollback procedure below.
- **Config error:** Revert environment variable in hosting platform.

If the cause is unclear: Roll back first, investigate second.

### Step 5 — Resolve

Apply the fix (in staging first if time permits), then promote to production.

### Step 6 — Post-Mortem

For P1/P2 incidents, create a post-mortem issue within 48 hours:
- What happened?
- Root cause.
- Timeline of detection → response → resolution.
- What prevented faster detection?
- Action items to prevent recurrence.

---

## Rollback Playbook

### Application Rollback (< 5 minutes)

1. Open the hosting platform (Vercel) dashboard.
2. Go to Deployments tab.
3. Find the last stable deployment.
4. Click "Redeploy" (or "Promote to Production").
5. Verify with smoke test (see [docs/ops/environments-deployments.md](environments-deployments.md)).

### Database Migration Rollback

**Step 1:** Identify the problematic migration file.

**Step 2:** Write and test a reversal script on a local copy:
```sql
-- Example: reverse adding a column
ALTER TABLE pharmacies DROP COLUMN IF EXISTS <column_name>;
```

**Step 3:** Take a manual Supabase backup before applying anything to production.

**Step 4:** Apply the reversal to staging first. Verify.

**Step 5:** Apply to production. Verify with smoke test.

**Step 6:** If data was corrupted (not just schema): restore from backup.

### Restoring from Supabase Backup

> Only for data corruption or destructive migration incidents. This is the most serious rollback — do not skip steps.

1. Go to Supabase Dashboard → Database → Backups.
2. Identify the backup from before the incident.
3. **Restore to a NEW Supabase project first** — do not overwrite production directly.
4. Connect the new project to staging environment and verify data integrity.
5. Run the full smoke test against the restored database.
6. If data is intact: update production environment variables to point to the restored project.
7. Apply any migrations that were made after the backup (if they are safe to re-apply).
8. Notify all active users of the maintenance window.

---

## Security Incident Playbook

### Suspected Credential Leak (API key / Supabase key exposed)

1. **Immediately** rotate the exposed key in the relevant dashboard (Supabase, Mapbox, geocoding provider).
2. Update the new key in the hosting platform environment variables.
3. Trigger a new deployment to pick up the rotated key.
4. Check git history: `git log -S "<leaked-value>" --all` — if found in history, the repo must be considered compromised.
5. If found in git history: contact all users to re-authenticate; assess whether any unauthorized data access occurred via Supabase Auth logs.
6. File a post-mortem.

### Unauthorized Access Suspected

1. Check Supabase Auth logs for unusual login activity.
2. Check `interaction_logs` for unexpected `author` values or entries at unusual times.
3. If unauthorized access is confirmed: revoke all active sessions via Supabase Auth admin panel.
4. Reset all admin passwords.
5. Review RLS policies — confirm they are active and correct.
6. File a post-mortem.

### RLS Accidentally Disabled

This is a P1 incident — all data is exposed to unauthenticated queries.

1. Immediately re-enable RLS:
   ```sql
   ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
   ALTER TABLE interaction_logs ENABLE ROW LEVEL SECURITY;
   ```
2. Verify policies are still present and correct.
3. Check Supabase logs for any queries made during the window RLS was off.
4. Notify tech lead.
5. File a post-mortem.

---

## On-Call Contacts

> Fill in before production launch.

| Role | Contact | Availability |
| :--- | :--- | :--- |
| Tech Lead | [name / contact] | Business hours ET + on-call for P1 |
| Admin | [name / contact] | Business hours ET |
