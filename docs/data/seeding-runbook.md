# Seeding Runbook — STROX CRM

> Repeatable, step-by-step process for importing the OCP pharmacy dataset into any Supabase environment. Safe to run on a fresh or existing database.

---

## Prerequisites

Before starting, confirm:

- [ ] Target Supabase project is the correct environment (dev / staging / production).
- [ ] Database schema migrations have been applied (all tables and enums exist).
- [ ] `OCPSearch.csv` is present in the project root or `scripts/data/` directory.
- [ ] `.env.local` (or equivalent) has `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_URL` set.
- [ ] Geocoding provider API key is set as `GEOCODING_API_KEY` in environment.

> **Warning:** Never run this runbook targeting production without first completing a successful staging run and reviewing the import report.

---

## Step 1 — Apply Schema Migrations

Ensure all database migrations are applied to the target environment before seeding:

```bash
# Using Supabase CLI
supabase db push --db-url <target-db-url>
```

Verify the `pharmacies` and `interaction_logs` tables and both enums (`pharmacy_status`, `interaction_type`) exist before proceeding.

---

## Step 2 — Validate CSV

Run the validation step alone first (dry run — no writes):

```bash
npx tsx scripts/import/validate-csv.ts --file OCPSearch.csv
```

Expected output: `import-validation-report.json` with zero hard failures. Resolve any hard failures before continuing.

---

## Step 3 — Sanitize and Normalize

Apply normalization rules from [docs/data/csv-contract.md](csv-contract.md):

```bash
npx tsx scripts/import/normalize-csv.ts \
  --input OCPSearch.csv \
  --output OCPSearch-normalized.csv
```

Expected output: `OCPSearch-normalized.csv` with clean, trimmed, properly-formatted fields.

---

## Step 4 — Geocode Addresses

Run the geocoding pipeline per [docs/data/geocoding-pipeline.md](geocoding-pipeline.md):

```bash
npx tsx scripts/import/geocode.ts \
  --input OCPSearch-normalized.csv \
  --output OCPSearch-geocoded.csv \
  --failures geocode-failures.csv
```

Expected outputs:
- `OCPSearch-geocoded.csv` — records with coordinates attached.
- `geocode-failures.csv` — records that failed geocoding (for manual review).
- `geocode-report.json` — run report with stats.

**Success criterion:** Geocode success rate ≥ 95%. If below 95%, investigate before proceeding.

---

## Step 5 — Manual Geocode Review *(if needed)*

For each record in `geocode-failures.csv`:

1. Search the pharmacy address using an external mapping tool.
2. Add `latitude` and `longitude` columns with verified values.
3. Run the manual override script:

```bash
npx tsx scripts/import/geocode-manual-override.ts \
  --input geocode-failures.csv
```

---

## Step 6 — Seed Database

Upsert the geocoded dataset into the target Supabase environment:

```bash
npx tsx scripts/import/seed.ts \
  --input OCPSearch-geocoded.csv \
  --env local   # or: staging | production
```

This script:
- Upserts on `accreditation_number` (see dedupe policy in [docs/data/csv-contract.md](csv-contract.md)).
- Sets `status = 'prospect'` for new records only.
- Preserves existing `status`, `latitude`, `longitude`, and `interaction_logs` for existing records.
- Outputs `import-report.json`.

---

## Step 7 — Verify Import

After seeding, verify:

```bash
# Check total pharmacy count
npx tsx scripts/import/verify-seed.ts --env local
```

Verification checks:
- [ ] Row count matches expected (~6,582 minus hard validation failures).
- [ ] Zero records with NULL `accreditation_number`.
- [ ] Coordinate coverage ≥ 95%.
- [ ] All statuses are `prospect` for newly seeded records.
- [ ] `import-report.json` shows zero silent failures.

---

## Step 8 — Archive Run Artifacts

Store the following files in a timestamped run folder (do not commit to git — store in secure storage):

```
imports/YYYYMMDD-HHMMSS/
  ├── import-validation-report.json
  ├── geocode-report.json
  ├── import-report.json
  ├── geocode-failures.csv
  └── OCPSearch-geocoded.csv   (if re-seeding may be needed)
```

---

## Re-Seeding Policy

The seed script is **idempotent** and safe to run multiple times:

- Existing records are updated (address fields only) — CRM history is never overwritten.
- New records are inserted as `prospect`.
- Running the script with an already-seeded database is a no-op for most records and outputs a report with `rows_updated_existing` count.

---

## Rollback

To undo a seeding run on dev or staging only (never on production without approval):

```sql
-- Truncate all pharmacy data (destructive — dev/staging only)
TRUNCATE TABLE interaction_logs CASCADE;
TRUNCATE TABLE pharmacies CASCADE;
```

Then re-run from Step 1. Do not use TRUNCATE on production — contact the tech lead for a safe rollback plan.
