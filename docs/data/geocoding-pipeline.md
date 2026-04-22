# Geocoding Pipeline — STROX CRM

> End-to-end process for converting pharmacy addresses to geographic coordinates (latitude/longitude). This process must be repeatable, observable, and non-destructive to existing CRM data.

---

## Provider

**Recommended:** [Mapbox Geocoding API](https://docs.mapbox.com/api/search/geocoding/) (reuses the existing Mapbox token).

**Alternative:** Google Maps Geocoding API or Nominatim (OpenStreetMap, free but rate-limited).

The geocoding pipeline is a **server-side script** — never run in the browser. The Mapbox token used must be a server-side token with geocoding scope, not the public browser token.

---

## Address Construction

For each pharmacy record, construct the geocoding query string as:

```
{address_line_1}, {city}, Ontario, Canada, {postal_code}
```

Example: `"123 Main Street, Mississauga, Ontario, Canada, L5B 3C1"`

**Why include "Ontario, Canada":** Constrains results to the correct province, reducing mismatches for city names that exist elsewhere.

---

## Batch Processing

- Process records in batches of **50** addresses per second to stay within free-tier and standard-plan rate limits.
- Use exponential backoff (initial: 1 s, max: 30 s, max retries: 3) on rate-limit (429) or server error (5xx) responses.
- If a record fails all 3 retries, mark it as `GEOCODE_FAILED` and continue — do not abort the full run.

---

## Confidence Threshold

| Score Range | Action |
| :--- | :--- |
| ≥ 0.75 | Accept — write coordinates to database |
| 0.50–0.74 | Accept with flag — write coordinates, set `geocode_confidence`, log a warning in run report |
| < 0.50 | Reject — write to `geocode-failures.csv` for manual review |
| No result returned | Reject — write to `geocode-failures.csv` |

The `geocode_confidence` column in the `pharmacies` table stores the raw provider confidence score (0.0–1.0) for every geocoded record regardless of threshold.

---

## Idempotency

- The pipeline checks `latitude IS NOT NULL` before geocoding a record.
- Records that already have coordinates are **skipped** by default.
- A `--force` flag may be passed to re-geocode all records (useful when changing providers or fixing quality issues). This will overwrite existing coordinates.

---

## Geocode Failures File

Records that fail geocoding are exported to `geocode-failures.csv` with the following columns:

| Column | Description |
| :--- | :--- |
| `accreditation_number` | OCP identifier |
| `company_name` | Pharmacy name |
| `address_line_1` | Original street address |
| `city` | City |
| `postal_code` | Postal code |
| `failure_reason` | `NO_RESULT`, `LOW_CONFIDENCE`, `API_ERROR`, `RETRY_EXHAUSTED` |
| `raw_confidence` | Provider score (if any result returned) |
| `raw_result` | Provider's best-match address string (for manual validation) |

---

## Manual Override

For records in `geocode-failures.csv`, an admin can manually provide coordinates:

1. Look up the pharmacy address using Google Maps or similar tool.
2. Add `latitude` and `longitude` columns to `geocode-failures.csv`.
3. Run the manual-override import script, which upserts coordinates for matching `accreditation_number` values.
4. Set `geocode_confidence = 1.0` for manually verified records.

---

## Run Report Format

The geocoding script outputs `geocode-report.json`:

```json
{
  "run_at": "ISO 8601 UTC timestamp",
  "provider": "mapbox",
  "total_records_processed": 6540,
  "already_geocoded_skipped": 0,
  "newly_geocoded": 6390,
  "accepted_high_confidence": 6250,
  "accepted_low_confidence": 140,
  "failed_low_confidence": 80,
  "failed_no_result": 50,
  "failed_api_error": 20,
  "geocode_success_rate": "97.7%"
}
```

---

## Security

- The geocoding API key is stored in `.env.local` as `GEOCODING_API_KEY`.
- It is **never** logged, printed to console, or written to any file.
- The geocoding script runs server-side only (Node.js / Deno script or Supabase Edge Function).
- If using Mapbox, use a separate restricted token for geocoding — not the public browser display token.
