# CSV Import Contract — STROX CRM

> Defines the expected format, validation rules, normalization steps, and dedupe policy for the `OCPSearch.csv` source file. The import script must validate against this contract before any data is written to the database.

---

## Source File

| Property | Value |
| :--- | :--- |
| File name | `OCPSearch.csv` |
| Encoding | UTF-8 (handle BOM if present) |
| Delimiter | Comma (`,`) |
| Quote character | Double-quote (`"`) |
| Approximate row count | ~6,582 |
| Header row | Yes — row 1 |

---

## Required Columns

| CSV Column Header | Maps To | Type | Required | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `Accreditation Number` | `accreditation_number` | text | **Yes** | Unique OCP identifier — dedupe key |
| `Name` | `company_name` | text | **Yes** | |
| `Address` | `address_line_1` | text | **Yes** | |
| `City` | `city` | text | **Yes** | |
| `Postal Code` | `postal_code` | text | **Yes** | Normalize to uppercase, no spaces |
| `Phone` | `phone` | text | No | Strip non-numeric except `+`, `-`, `(`, `)`, space |
| `Fax` | `fax` | text | No | Same normalization as phone |

> **Note:** Exact CSV column headers may vary — map by header name case-insensitively. If headers do not match, abort with a detailed error before writing any data.

---

## Validation Rules

### Hard Failures (abort row — do not import)
- `accreditation_number` is NULL or empty string.
- `company_name` is NULL or empty string.
- `address_line_1` is NULL or empty string.
- `city` is NULL or empty string after trimming.
- `postal_code` is NULL, empty, or does not match Ontario pattern (`[A-Z][0-9][A-Z] [0-9][A-Z][0-9]` or equivalent without space).

### Soft Failures (import with flag — do not geocode)
- `phone` or `fax` is present but contains only non-numeric characters (strip and set to NULL with warning).
- `postal_code` normalizes to a valid pattern but has extra characters removed.

### Warnings (log only — do not affect import)
- Unexpectedly long field values (e.g., `company_name` > 200 characters).
- Unknown extra columns in the CSV (ignore extra columns; do not fail).

---

## Normalization Steps

Apply in this order before writing to the database:

1. **Trim whitespace** from all string fields (leading and trailing).
2. **Postal code:** uppercase, remove internal spaces → store as `A1A1A1` format.
3. **Phone / Fax:** strip all non-digit characters except `+`. Store as cleaned string. If result is empty, store NULL.
4. **Company name:** trim only. Preserve casing.
5. **City:** trim and title-case (e.g., `MISSISSAUGA` → `Mississauga`).
6. **Accreditation number:** trim and store as-is (preserve OCP format).

---

## Dedupe Policy

- Dedupe key: `accreditation_number`.
- Strategy: **upsert** — if a record with the same `accreditation_number` already exists in the database, **update** the non-status fields (`company_name`, `address_line_1`, `city`, `postal_code`, `phone`, `fax`) but **preserve** `status`, `latitude`, `longitude`, `geocode_confidence`, and all `interaction_logs`.
- Rationale: Protects CRM history on re-import while allowing address corrections.
- New records (no existing match) are inserted with `status = 'prospect'`.

---

## Default Values on Import

| Column | Default |
| :--- | :--- |
| `status` | `prospect` |
| `latitude` | NULL (set by geocoding pipeline) |
| `longitude` | NULL (set by geocoding pipeline) |
| `geocode_confidence` | NULL (set by geocoding pipeline) |

---

## Import Report Format

The import script must output a report to stdout and save it as `import-report.json`:

```json
{
  "run_at": "ISO 8601 UTC timestamp",
  "source_file": "OCPSearch.csv",
  "total_rows_in_csv": 6582,
  "rows_imported": 6540,
  "rows_updated_existing": 0,
  "rows_skipped_duplicate": 0,
  "rows_failed_validation": 42,
  "rows_pending_geocoding": 6540,
  "failures": [
    {
      "row": 15,
      "accreditation_number": null,
      "reason": "Missing accreditation_number"
    }
  ]
}
```

**Zero silent failures policy:** Every input row must appear in exactly one of: imported, updated, skipped, or failed. The sum of all categories must equal `total_rows_in_csv`.
