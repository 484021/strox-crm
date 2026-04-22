# User Roles & Permissions — STROX CRM

> MVP has a single `admin` role. This document defines that role's permissions and documents future role expansion for post-MVP planning.

---

## MVP: Admin Role

All authenticated users in MVP are `admin`. There is no role selection or assignment UI in MVP — role is granted via Supabase dashboard invite.

### Permissions Matrix

| Action | Admin (MVP) |
| :--- | :--- |
| View map with all pharmacies | ✅ |
| Apply city / status filters | ✅ |
| View pharmacy detail panel | ✅ |
| View interaction log history | ✅ |
| Create manual interaction log entry | ✅ |
| Change pharmacy status | ✅ |
| Trigger geocoding re-run for a record | ✅ |
| Run data import / seeding script | ✅ |
| Log in via email + password | ✅ |
| Access Supabase dashboard | ✅ (separately managed) |

---

## Post-MVP Roles *(Not Implemented in MVP)*

> Defined here for planning purposes only. Do not implement until explicitly scoped and docs updated.

### `sales_rep`
Intended for individual sales team members. Restricted from bulk or destructive actions.

| Action | Sales Rep (Post-MVP) |
| :--- | :--- |
| View map with all pharmacies | ✅ |
| View pharmacy detail panel | ✅ |
| View interaction log history | ✅ |
| Create manual interaction log entry | ✅ |
| Change pharmacy status (forward transitions only) | ✅ |
| Set `inactive` status | ❌ (Admin only) |
| Re-activate `inactive` → `prospect` | ❌ (Admin only) |
| Run data import scripts | ❌ |
| Access Supabase dashboard | ❌ |

### `ops_manager`
Intended for operations team; read-only visibility across the pipeline.

| Action | Ops Manager (Post-MVP) |
| :--- | :--- |
| View map with all pharmacies | ✅ |
| View pharmacy detail panel | ✅ |
| View interaction log history | ✅ |
| Create manual interaction log entry | ❌ |
| Change pharmacy status | ❌ |
| Run data import scripts | ❌ |
| Access Supabase dashboard | ❌ |

---

## Supabase Role Mapping

| Application Role | Supabase JWT Claim | RLS Policy |
| :--- | :--- | :--- |
| `admin` | `role = 'admin'` (set in user metadata) | Full read/write on `pharmacies` and `interaction_logs` |
| *(sales_rep — post-MVP)* | `role = 'sales_rep'` | Read all + write own `interaction_logs` + forward-only status changes |
| *(ops_manager — post-MVP)* | `role = 'ops_manager'` | Read-only on all tables |
| Unauthenticated | None | Zero rows returned on all tables |

See [docs/security/rbac-rls.md](../security/rbac-rls.md) for the full RLS policy design.

---

## Account Management (MVP)

- Accounts created via Supabase dashboard **invite only**. No public sign-up endpoint.
- Admin sets initial password; user must change on first login (recommended, not enforced in MVP).
- Account deactivation: revoke session via Supabase Auth admin panel.
- No account self-service (no password reset UI in MVP — use Supabase email flow).
