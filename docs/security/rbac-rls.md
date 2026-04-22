# RBAC & RLS — STROX CRM

> Authorization model, Supabase role configuration, and Row-Level Security policy design. This document is the implementation contract for all access control in the system.

---

## MVP Access Model

Single role: `admin`. All authenticated users have full read/write access to all pharmacy and interaction log records. Unauthenticated users receive zero rows on all tables.

Multi-role expansion (`sales_rep`, `ops_manager`) is post-MVP — see [docs/product/user-roles-permissions.md](../product/user-roles-permissions.md).

---

## Role Configuration in Supabase Auth

Supabase Auth uses JWT tokens. The application role is stored in the JWT metadata:

### Setting the Admin Role on Invite

When creating an admin account via the Supabase dashboard:

1. Create the user via Supabase Auth Admin panel.
2. Set the user's `raw_user_meta_data` to include `{ "role": "admin" }`.
3. The JWT will include `user_metadata.role = 'admin'` on login.

### JWT Claim Used in RLS

RLS policies check: `auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'`

> **Note:** Use `user_metadata` (user-set) not `app_metadata` (admin-set) for MVP simplicity. For production-grade role enforcement, migrate to `app_metadata` (controlled only by the Supabase service role) in a post-MVP security hardening pass.

---

## RLS Policies

### Enable RLS

```sql
ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharmacies FORCE ROW LEVEL SECURITY;

ALTER TABLE interaction_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE interaction_logs FORCE ROW LEVEL SECURITY;
```

`FORCE ROW LEVEL SECURITY` ensures even the table owner (superuser) is subject to policies when connecting as a regular user.

---

### `pharmacies` Policies

#### SELECT — Admin Read All

```sql
CREATE POLICY "admin_select_pharmacies"
  ON pharmacies
  FOR SELECT
  TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );
```

#### INSERT — Admin Insert

```sql
CREATE POLICY "admin_insert_pharmacies"
  ON pharmacies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );
```

#### UPDATE — Admin Update

```sql
CREATE POLICY "admin_update_pharmacies"
  ON pharmacies
  FOR UPDATE
  TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  )
  WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );
```

#### DELETE — No Delete in MVP

No DELETE policy is created for `pharmacies` in MVP. Pharmacies can be set to `inactive` status instead.

---

### `interaction_logs` Policies

#### SELECT — Admin Read All

```sql
CREATE POLICY "admin_select_interaction_logs"
  ON interaction_logs
  FOR SELECT
  TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );
```

#### INSERT — Admin Insert Only

```sql
CREATE POLICY "admin_insert_interaction_logs"
  ON interaction_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );
```

#### UPDATE / DELETE — None

No UPDATE or DELETE policies on `interaction_logs`. Entries are immutable (append-only) in MVP. This is a deliberate audit integrity decision.

---

## Verification

After applying all policies, verify RLS is working:

### Test 1: Unauthenticated Request Returns Zero Rows

Using the Supabase anon key (no auth header):
```bash
curl -X GET \
  'https://<project>.supabase.co/rest/v1/pharmacies?select=*&limit=1' \
  -H 'apikey: <anon_key>'
```
Expected: empty array `[]` or `403` response.

### Test 2: Authenticated Admin Returns Rows

Using a valid admin JWT:
```bash
curl -X GET \
  'https://<project>.supabase.co/rest/v1/pharmacies?select=*&limit=1' \
  -H 'apikey: <anon_key>' \
  -H 'Authorization: Bearer <admin_jwt>'
```
Expected: array with pharmacy records.

### Test 3: Invalid Role Returns Zero Rows

Using a JWT where `user_metadata.role = 'guest'`:
Expected: empty array `[]`.

---

## Post-MVP Role Expansion

When adding `sales_rep` and `ops_manager` roles:

1. Update `user_metadata` for new users to include the appropriate role.
2. Add new RLS policies for each role on each table (additive — do not modify existing admin policies).
3. Update `docs/product/user-roles-permissions.md` with the updated matrix.
4. Update this document with the new policy DDL.
5. Test all three roles in a staging environment before production deploy.

Example `sales_rep` SELECT policy (post-MVP reference):
```sql
CREATE POLICY "sales_rep_select_pharmacies"
  ON pharmacies
  FOR SELECT
  TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'sales_rep'
  );
```
