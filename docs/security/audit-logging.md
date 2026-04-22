# Audit Logging — STROX CRM

> Defines what is audited, how it is stored, retention policy, and access rules. Audit integrity is a core requirement — logs must be immutable and attributable.

---

## Audit Strategy

STROX CRM uses a **two-tier audit approach**:

1. **Application-level audit:** The `interaction_logs` table serves as the primary CRM audit trail. Every significant action on a pharmacy record is logged here with author, timestamp, and type.
2. **Database-level audit:** Supabase provides a Postgres WAL (write-ahead log) and optionally `pg_audit` extension for low-level DB change capture. Used for security investigations — not day-to-day review.

---

## Auditable Events

### Application Events (stored in `interaction_logs`)

| Event | `type` Value | Trigger | `body` Content |
| :--- | :--- | :--- | :--- |
| Pharmacy status changed | `status_change` | Automatic — DB trigger on `pharmacies.status` UPDATE | `"Status changed from {old} to {new}."` |
| Sales call logged | `call` | Manual — Admin submits form | Admin-entered call summary |
| Email interaction logged | `email` | Manual — Admin submits form | Admin-entered email summary |
| Site visit logged | `visit` | Manual — Admin submits form | Admin-entered visit notes |
| Internal note added | `note` | Manual — Admin submits form | Admin-entered note |

**All entries include:** `pharmacy_id`, `author` (admin username), `type`, `body`, `created_at` (system UTC).

### System Events (captured in Supabase logs / hosting platform)

| Event | Where Captured | Retention |
| :--- | :--- | :--- |
| Admin login (success) | Supabase Auth logs | 30 days |
| Admin login (failure) | Supabase Auth logs | 30 days |
| Session expiry / logout | Supabase Auth logs | 30 days |
| RLS policy denial (unauthorized query attempt) | Supabase Postgres logs | 7 days |
| API errors (5xx) | Hosting platform / error tracker | 30 days |

---

## Immutability

`interaction_logs` entries are **append-only**:

- No UPDATE policy on `interaction_logs` table (enforced by RLS — see [docs/security/rbac-rls.md](rbac-rls.md)).
- No DELETE policy on `interaction_logs` table.
- `created_at` is set by the database default (`now()`) — the application layer must never supply a client-provided timestamp for this field.
- `status_change` entries are system-generated via DB trigger — not creatable via the application's manual log entry form.

---

## Author Attribution

- `author` field is always set to the **authenticated admin's username** at the time of entry creation.
- The application layer sets `author` from `supabase.auth.getUser().user.email` (or display name if set in user metadata).
- `author` must never be user-supplied from a form input.
- If the auth session cannot be resolved at write time, the insertion must fail — do not write with a null or anonymous author.

---

## Retention Policy

| Audit Data | Retention | Deletion Method |
| :--- | :--- | :--- |
| `interaction_logs` entries | 24 months from `created_at` | `[POST-MVP]` Automated purge job (admin-only trigger) |
| Supabase Auth logs | 30 days | Supabase platform automatic |
| Error tracking events | 30 days | Error tracking platform automatic |
| Import run reports | 90 days | Manual deletion from secure artifact storage |

> **MVP Note:** Automated 24-month purge job is not implemented in MVP. Entries accumulate. Post-MVP, add a scheduled Supabase Edge Function to purge records older than 24 months and emit a `note` audit entry recording the purge.

---

## Access to Audit Logs

| Role | Access | Notes |
| :--- | :--- | :--- |
| `admin` | Full read via `interaction_logs` query | Via Pharmacy Detail panel or direct Supabase query |
| Unauthenticated | None | RLS returns zero rows |
| *(sales_rep — post-MVP)* | Read-only via Pharmacy Detail panel | RLS read policy only |
| *(ops_manager — post-MVP)* | Read-only via Pharmacy Detail panel | RLS read policy only |

Direct database access (Supabase dashboard) is limited to system administrators managing the Supabase project.

---

## What Must NOT Be Logged

To prevent PII leakage in external systems:

- Full pharmacy PII (name, address, phone) must not appear in application error logs.
- Interaction log `body` content must not appear in error tracking payloads.
- Admin email addresses must not appear in application-level logs (only in Supabase Auth logs, which are isolated).
- API keys and secrets must never appear in any log.

If an error reporting tool (e.g., Sentry) is used, configure `beforeSend` to strip any event properties containing pharmacy fields.

---

## Future Enhancements (Post-MVP)

| Enhancement | Description |
| :--- | :--- |
| Automated purge job | Scheduled Edge Function to remove `interaction_logs` entries older than 24 months |
| Export audit trail | Admin-downloadable CSV of interaction history for a pharmacy or date range |
| `pg_audit` extension | Low-level DB change capture for all INSERT/UPDATE on `pharmacies` |
| Webhook alerts | Alert to admin email/Slack on suspicious auth events (multiple failed logins) |
