# Database Schema — STROX CRM

> Authoritative reference for all tables, enums, indexes, constraints, RLS policies, and migration conventions. Update this document whenever a migration is applied.

---

## Migration Conventions

| Convention | Rule |
| :--- | :--- |
| File naming | `YYYYMMDD_NNN_description.sql` (e.g., `20260421_001_initial_schema.sql`) |
| Storage location | `supabase/migrations/` |
| Reversibility | Every migration must include a DOWN section or document why it is irreversible |
| Enum changes | Only **add** new values — never rename or remove in MVP |
| Column removal | Mark as deprecated first (rename with `_deprecated` suffix in a minor release), remove in a subsequent migration |
| Running migrations | `supabase db push` via Supabase CLI; CI applies automatically on deploy |
| Never modify | Do not edit or delete existing migration files — append only |

---

## Enums

### `pharmacy_status`

```sql
CREATE TYPE pharmacy_status AS ENUM (
  'prospect',
  'contacted',
  'onboarding',
  'client',
  'inactive'
);
```

### `interaction_type`

```sql
CREATE TYPE interaction_type AS ENUM (
  'call',
  'email',
  'visit',
  'note',
  'status_change'
);
```

---

## Table: `pharmacies`

```sql
CREATE TABLE pharmacies (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  accreditation_number  TEXT NOT NULL UNIQUE,
  company_name          TEXT NOT NULL,
  address_line_1        TEXT,
  city                  TEXT,
  postal_code           TEXT,
  phone                 TEXT,
  fax                   TEXT,
  status                pharmacy_status NOT NULL DEFAULT 'prospect',
  latitude              FLOAT8,
  longitude             FLOAT8,
  geocode_confidence    FLOAT4,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Indexes

```sql
-- City filter (most common filter query)
CREATE INDEX idx_pharmacies_city ON pharmacies (city);

-- Status filter (second most common)
CREATE INDEX idx_pharmacies_status ON pharmacies (status);

-- Map viewport queries (bounding box — spatial index preferred if PostGIS available)
CREATE INDEX idx_pharmacies_coords ON pharmacies (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- Import dedupe key
-- (covered by UNIQUE constraint on accreditation_number)
```

### `updated_at` Trigger

```sql
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER pharmacies_set_updated_at
BEFORE UPDATE ON pharmacies
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

---

## Table: `interaction_logs`

```sql
CREATE TABLE interaction_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id  UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  author       TEXT NOT NULL,
  type         interaction_type NOT NULL,
  body         TEXT NOT NULL CHECK (char_length(body) <= 2000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Indexes

```sql
-- Fetch all logs for a pharmacy (most common query pattern)
CREATE INDEX idx_interaction_logs_pharmacy_id ON interaction_logs (pharmacy_id, created_at DESC);
```

### Constraints

- `body` is max 2,000 characters — enforced by CHECK constraint.
- `created_at` is system-set — application layer must not send a client-provided timestamp.
- Entries are **append-only** — no UPDATE or DELETE allowed via application RLS.

---

## Row-Level Security (RLS) Policies

RLS must be **enabled** on both tables. See [docs/security/rbac-rls.md](../security/rbac-rls.md) for full policy design.

### Enabling RLS

```sql
ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE interaction_logs ENABLE ROW LEVEL SECURITY;
```

### MVP Admin Policies (summary)

```sql
-- pharmacies: admin read
CREATE POLICY "admin_select_pharmacies"
  ON pharmacies FOR SELECT
  USING (auth.jwt() ->> 'role' = 'admin');

-- pharmacies: admin insert
CREATE POLICY "admin_insert_pharmacies"
  ON pharmacies FOR INSERT
  WITH CHECK (auth.jwt() ->> 'role' = 'admin');

-- pharmacies: admin update
CREATE POLICY "admin_update_pharmacies"
  ON pharmacies FOR UPDATE
  USING (auth.jwt() ->> 'role' = 'admin');

-- interaction_logs: admin read
CREATE POLICY "admin_select_interaction_logs"
  ON interaction_logs FOR SELECT
  USING (auth.jwt() ->> 'role' = 'admin');

-- interaction_logs: admin insert only (no update/delete)
CREATE POLICY "admin_insert_interaction_logs"
  ON interaction_logs FOR INSERT
  WITH CHECK (auth.jwt() ->> 'role' = 'admin');
```

> No DELETE policy on `interaction_logs` — entries are immutable in MVP.

---

## Migration History

| Migration File | Applied | Description |
| :--- | :--- | :--- |
| `20260421_001_initial_schema.sql` | 2026-04-21 | Create enums, `pharmacies`, `interaction_logs`, indexes, triggers, RLS |

---

## Planned Future Migrations *(Post-MVP)*

| Feature | Anticipated Change |
| :--- | :--- |
| Detrack integration | Add `drivers` table |
| Onboarding portals | Add `onboarding_submissions` table |
| VSC tracking | Add columns to `drivers` table |
| Multi-role RBAC | Update RLS policies; no schema change required |

---

## Backup Policy

- Supabase provides daily automated backups on paid plans.
- Before any production migration: take a manual backup via Supabase dashboard.
- Backup retention: minimum 7 days (30 days recommended for production).
- Restore test: perform a test restore to staging at least once per quarter.

See [docs/ops/incident-response.md](../ops/incident-response.md) for restore procedures.
