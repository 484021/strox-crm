/**
 * scripts/geocode.ts
 *
 * Geocodes all pharmacies in the database that have NULL latitude/longitude
 * using the Mapbox Geocoding API.
 *
 * Usage:
 *   npx tsx scripts/geocode.ts           # geocode new records only
 *   npx tsx scripts/geocode.ts --force   # re-geocode all records
 *
 * Requires in .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   NEXT_PUBLIC_MAPBOX_TOKEN
 */

import * as dotenv from 'dotenv'
import * as fs from 'fs'
import * as path from 'path'
import { createClient } from '@supabase/supabase-js'

// Load environment variables — try .env.local first, then .env
const envLocal = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envLocal)) {
  dotenv.config({ path: envLocal })
} else {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') })
}

// ── Config ─────────────────────────────────────────────────────────────────
const FORCE = process.argv.includes('--force')
const REQUESTS_PER_SECOND = 50
const DELAY_BETWEEN_BATCHES_MS = 1000 // 1s between each batch of 50
const MAX_RETRIES = 3
const FAILURES_FILE = path.join(process.cwd(), 'geocode-failures.csv')
const RUN_REPORT_FILE = path.join(process.cwd(), 'geocode-run-report.json')

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌  NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local')
  process.exit(1)
}
if (!MAPBOX_TOKEN) {
  console.error('❌  NEXT_PUBLIC_MAPBOX_TOKEN must be set in .env.local')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

// ── Types ─────────────────────────────────────────────────────────────────
interface PharmacyRow {
  id: string
  accreditation_number: string
  company_name: string
  address_line_1: string | null
  city: string | null
  postal_code: string | null
}

interface GeocodeFailure {
  accreditation_number: string
  company_name: string
  address_line_1: string
  city: string
  postal_code: string
  failure_reason: 'NO_RESULT' | 'LOW_CONFIDENCE' | 'API_ERROR' | 'RETRY_EXHAUSTED'
  raw_confidence: number | null
  raw_result: string
}

interface RunReport {
  started_at: string
  finished_at: string
  mode: 'incremental' | 'force'
  total_candidates: number
  geocoded_accepted: number
  geocoded_flagged: number
  geocoded_failed: number
  failures_file: string
}

// ── Geocoding ──────────────────────────────────────────────────────────────
function buildQuery(p: PharmacyRow): string {
  const parts = [
    p.address_line_1,
    p.city,
    'Ontario',
    'Canada',
    p.postal_code,
  ].filter(Boolean)
  return parts.join(', ')
}

async function geocodeAddress(
  query: string,
  attempt = 1,
): Promise<{ lat: number; lng: number; confidence: number; placeName: string } | null> {
  const encoded = encodeURIComponent(query)
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?access_token=${MAPBOX_TOKEN}&country=CA&limit=1&types=address`

  let response: Response
  try {
    response = await fetch(url)
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      const wait = Math.min(1000 * 2 ** (attempt - 1), 30000)
      await sleep(wait)
      return geocodeAddress(query, attempt + 1)
    }
    return null
  }

  if (response.status === 429 || response.status >= 500) {
    if (attempt < MAX_RETRIES) {
      const wait = Math.min(1000 * 2 ** (attempt - 1), 30000)
      await sleep(wait)
      return geocodeAddress(query, attempt + 1)
    }
    return null
  }

  if (!response.ok) return null

  const data = await response.json() as {
    features: { center: [number, number]; relevance: number; place_name: string }[]
  }

  if (!data.features || data.features.length === 0) return null

  const feature = data.features[0]
  return {
    lng: feature.center[0],
    lat: feature.center[1],
    confidence: feature.relevance,
    placeName: feature.place_name,
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  const startedAt = new Date().toISOString()
  console.log(`🌍  Geocoding pipeline started (mode: ${FORCE ? 'force' : 'incremental'})`)

  // Fetch all candidates (paginate — Supabase caps at 1000 rows per request)
  const PAGE_SIZE = 1000
  const pharmacies: PharmacyRow[] = []
  let page = 0
  while (true) {
    let query = supabase
      .from('pharmacies')
      .select('id, accreditation_number, company_name, address_line_1, city, postal_code')
      .order('created_at', { ascending: true })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)

    if (!FORCE) {
      query = query.is('latitude', null)
    }

    const { data, error } = await query
    if (error) {
      console.error('❌  Failed to fetch pharmacies:', error.message)
      process.exit(1)
    }
    const batch = (data ?? []) as PharmacyRow[]
    pharmacies.push(...batch)
    if (batch.length < PAGE_SIZE) break
    page++
  }
  console.log(`📊  ${pharmacies.length} pharmacies to geocode`)

  if (pharmacies.length === 0) {
    console.log('✅  Nothing to geocode.')
    process.exit(0)
  }

  const failures: GeocodeFailure[] = []
  let accepted = 0
  let flagged = 0
  let failed = 0
  let processed = 0

  // Process in batches of REQUESTS_PER_SECOND
  for (let i = 0; i < pharmacies.length; i += REQUESTS_PER_SECOND) {
    const batch = pharmacies.slice(i, i + REQUESTS_PER_SECOND)
    const batchStart = Date.now()

    await Promise.all(
      batch.map(async (pharmacy) => {
        const query = buildQuery(pharmacy)
        const result = await geocodeAddress(query)
        processed++

        if (!result) {
          // All retries failed
          failed++
          failures.push({
            accreditation_number: pharmacy.accreditation_number,
            company_name: pharmacy.company_name,
            address_line_1: pharmacy.address_line_1 ?? '',
            city: pharmacy.city ?? '',
            postal_code: pharmacy.postal_code ?? '',
            failure_reason: 'RETRY_EXHAUSTED',
            raw_confidence: null,
            raw_result: '',
          })
          return
        }

        if (result.confidence < 0.50) {
          // Low confidence — reject
          failed++
          failures.push({
            accreditation_number: pharmacy.accreditation_number,
            company_name: pharmacy.company_name,
            address_line_1: pharmacy.address_line_1 ?? '',
            city: pharmacy.city ?? '',
            postal_code: pharmacy.postal_code ?? '',
            failure_reason: 'LOW_CONFIDENCE',
            raw_confidence: result.confidence,
            raw_result: result.placeName,
          })
          return
        }

        // Write to DB
        const { error: updateError } = await supabase
          .from('pharmacies')
          .update({
            latitude: result.lat,
            longitude: result.lng,
            geocode_confidence: result.confidence,
          })
          .eq('id', pharmacy.id)

        if (updateError) {
          console.error(`  ⚠️  DB update failed for ${pharmacy.accreditation_number}: ${updateError.message}`)
          failed++
          return
        }

        if (result.confidence < 0.75) {
          flagged++
        } else {
          accepted++
        }
      }),
    )

    process.stdout.write(`\r  ${processed}/${pharmacies.length}  ✅ ${accepted}  ⚠️  ${flagged}  ❌ ${failed}`)

    // Rate limiting: wait for the rest of the 1-second window
    const elapsed = Date.now() - batchStart
    if (elapsed < DELAY_BETWEEN_BATCHES_MS && i + REQUESTS_PER_SECOND < pharmacies.length) {
      await sleep(DELAY_BETWEEN_BATCHES_MS - elapsed)
    }
  }

  console.log('\n')

  // Write failures CSV
  if (failures.length > 0) {
    const headers = [
      'accreditation_number',
      'company_name',
      'address_line_1',
      'city',
      'postal_code',
      'failure_reason',
      'raw_confidence',
      'raw_result',
    ]
    const csvLines = [
      headers.join(','),
      ...failures.map((f) =>
        headers.map((h) => {
          const val = String(f[h as keyof GeocodeFailure] ?? '')
          return val.includes(',') ? `"${val}"` : val
        }).join(',')
      ),
    ]
    fs.writeFileSync(FAILURES_FILE, csvLines.join('\n'))
    console.log(`📋  ${failures.length} failures written to: geocode-failures.csv`)
    console.log('    Review and manually enter coordinates, then re-run with --force on those records.')
  }

  // Write run report
  const report: RunReport = {
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    mode: FORCE ? 'force' : 'incremental',
    total_candidates: pharmacies.length,
    geocoded_accepted: accepted,
    geocoded_flagged: flagged,
    geocoded_failed: failed,
    failures_file: failures.length > 0 ? FAILURES_FILE : '',
  }
  fs.writeFileSync(RUN_REPORT_FILE, JSON.stringify(report, null, 2))

  console.log(`\n🎉  Done!`)
  console.log(`    ✅  ${accepted} accepted (≥0.75 confidence)`)
  console.log(`    ⚠️   ${flagged} flagged (0.50–0.74 confidence)`)
  console.log(`    ❌  ${failed} failed / low confidence`)
  console.log(`    📋  Run report: geocode-run-report.json`)
}

main().catch((err) => {
  console.error('❌  Unexpected error:', err)
  process.exit(1)
})
