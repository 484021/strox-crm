-- Migration: 20260421_001_initial_schema.sql
-- Description: Initial schema for STROX CRM — enums, pharmacies, interaction_logs, indexes, RLS policies, triggers
-- Reversible: Yes — see DOWN section at bottom of file

-- ─── Enums ────────────────────────────────────────────────────────────────────
CREATE TYPE pharmacy_status AS ENUM (
  'prospect',
  'contacted',
  'onboarding',
  'client',
  'inactive'
);

CREATE TYPE interaction_type AS ENUM (
  'call',
  'email',
  'visit',
  'note',
  'status_change'
);

-- ─── pharmacies ───────────────────────────────────────────────────────────────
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

-- ─── interaction_logs ─────────────────────────────────────────────────────────
-- Append-only: no UPDATE or DELETE RLS policies are defined.
CREATE TABLE interaction_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id   UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  author        TEXT NOT NULL,
  type          interaction_type NOT NULL,
  body          TEXT NOT NULL CHECK (char_length(body) <= 2000),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX idx_pharmacies_city    ON pharmacies (city);
CREATE INDEX idx_pharmacies_status  ON pharmacies (status);
CREATE INDEX idx_pharmacies_coords  ON pharmacies (latitude, longitude);

CREATE INDEX idx_interaction_logs_pharmacy
  ON interaction_logs (pharmacy_id, created_at DESC);

-- ─── updated_at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_pharmacies_updated_at
  BEFORE UPDATE ON pharmacies
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── Auto-log trigger: status_change ─────────────────────────────────────────
-- Inserts a system status_change log entry whenever pharmacy.status changes.
-- author is set to 'system' here; the application layer overrides this
-- by calling update_pharmacy_status(pharmacy_id, new_status, author) RPC instead
-- of a raw UPDATE when possible. The trigger acts as a safety net.
CREATE OR REPLACE FUNCTION log_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO interaction_logs (pharmacy_id, author, type, body)
    VALUES (
      NEW.id,
      'system',
      'status_change',
      '{"from":"' || OLD.status || '","to":"' || NEW.status || '"}'
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_pharmacies_status_change
  AFTER UPDATE OF status ON pharmacies
  FOR EACH ROW EXECUTE FUNCTION log_status_change();

-- ─── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharmacies FORCE ROW LEVEL SECURITY;

ALTER TABLE interaction_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE interaction_logs FORCE ROW LEVEL SECURITY;

-- pharmacies: admin SELECT
CREATE POLICY "admin_select_pharmacies"
  ON pharmacies FOR SELECT TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );

-- pharmacies: admin INSERT
CREATE POLICY "admin_insert_pharmacies"
  ON pharmacies FOR INSERT TO authenticated
  WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );

-- pharmacies: admin UPDATE
CREATE POLICY "admin_update_pharmacies"
  ON pharmacies FOR UPDATE TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  )
  WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );

-- interaction_logs: admin SELECT
CREATE POLICY "admin_select_interaction_logs"
  ON interaction_logs FOR SELECT TO authenticated
  USING (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );

-- interaction_logs: admin INSERT (no UPDATE/DELETE — append-only)
CREATE POLICY "admin_insert_interaction_logs"
  ON interaction_logs FOR INSERT TO authenticated
  WITH CHECK (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
  );

-- ─── DOWN ─────────────────────────────────────────────────────────────────────
-- To reverse this migration run the following (non-production only):
--
-- DROP TRIGGER IF EXISTS trg_pharmacies_status_change ON pharmacies;
-- DROP TRIGGER IF EXISTS trg_pharmacies_updated_at ON pharmacies;
-- DROP FUNCTION IF EXISTS log_status_change();
-- DROP FUNCTION IF EXISTS set_updated_at();
-- DROP TABLE IF EXISTS interaction_logs;
-- DROP TABLE IF EXISTS pharmacies;
-- DROP TYPE IF EXISTS interaction_type;
-- DROP TYPE IF EXISTS pharmacy_status;
