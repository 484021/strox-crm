/**
 * scripts/import-csv.ts
 * 
 * Reads OCPSearch.csv, validates, normalizes, and upserts pharmacies into Supabase.
 * 
 * Usage:
 *   npx tsx scripts/import-csv.ts [path/to/OCPSearch.csv]
 *   
 * Defaults to: C:\Users\Santhosh\Downloads\Growth Mindset Money\50k\VO\OCPSearch.csv
 * 
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local (server-side only).
 */

import * as dotenv from 'dotenv'
import * as fs from 'fs'
import * as path from 'path'
import { parse } from 'csv-parse'
import { createClient } from '@supabase/supabase-js'

// Load environment variables — try .env.local first, then .env
const envLocal = path.resolve(process.cwd(), '.env.local')
const envFallback = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envLocal)) {
  dotenv.config({ path: envLocal })
} else {
  dotenv.config({ path: envFallback })
}

// ── Config ─────────────────────────────────────────────────────────────────
const CSV_PATH =
  process.argv[2] ??
  'C:\\Users\\Santhosh\\Downloads\\Growth Mindset Money\\50k\\VO\\OCPSearch.csv'

const UPSERT_BATCH_SIZE = 100

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    '❌  NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local',
  )
  process.exit(1)
}

// Service role client — bypasses RLS for bulk insert. Server-side scripts only.
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

// ── Column mapping ──────────────────────────────────────────────────────────
// Maps actual CSV headers (lowercased, underscores/spaces normalised) → canonical field names.
// The OCPSearch.csv uses underscored names: Accreditation_Number, Company_Name, etc.
function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, '_')
}

const HEADER_MAP: Record<string, string> = {
  accreditation_number: 'accreditation_number',
  company_name: 'company_name',
  name: 'company_name',
  address_1: 'address_line_1',
  address: 'address_line_1',
  address_line_1: 'address_line_1',
  city: 'city',
  zip: 'postal_code',
  postal_code: 'postal_code',
  phone: 'phone',
  fax: 'fax',
  // address_2 and status (OCP status) are intentionally ignored
}

// ── Normalization helpers ───────────────────────────────────────────────────
function normalizePostalCode(raw: string): string | null {
  if (!raw) return null
  const stripped = raw.replace(/\s+/g, '').toUpperCase()
  // Canadian postal code pattern: A1A1A1
  if (/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(stripped)) return stripped
  return null
}

function normalizePhone(raw: string): string | null {
  if (!raw) return null
  const cleaned = raw.replace(/[^\d+\-()\s]/g, '').trim()
  if (!cleaned || cleaned.replace(/\D/g, '').length < 7) return null
  return cleaned
}

function titleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

// ── Validation ──────────────────────────────────────────────────────────────
interface RawRow {
  accreditation_number?: string
  company_name?: string
  address_line_1?: string
  city?: string
  postal_code?: string
  phone?: string
  fax?: string
}

interface ValidRow {
  accreditation_number: string
  company_name: string
  address_line_1: string
  city: string
  postal_code: string
  phone: string | null
  fax: string | null
  status: 'prospect'
}

interface ImportReport {
  total_rows: number
  imported: number
  skipped_hard_failure: number
  upserted_existing: number
  inserted_new: number
  errors: { row: number; reason: string; data: Record<string, string> }[]
}

function validateRow(raw: RawRow, rowIndex: number, report: ImportReport): ValidRow | null {
  const acc = raw.accreditation_number?.trim()
  if (!acc) {
    report.skipped_hard_failure++
    report.errors.push({ row: rowIndex, reason: 'Missing accreditation_number', data: raw as Record<string, string> })
    return null
  }

  const name = raw.company_name?.trim()
  if (!name) {
    report.skipped_hard_failure++
    report.errors.push({ row: rowIndex, reason: 'Missing company_name', data: raw as Record<string, string> })
    return null
  }

  const address = raw.address_line_1?.trim()
  if (!address) {
    report.skipped_hard_failure++
    report.errors.push({ row: rowIndex, reason: 'Missing address_line_1', data: raw as Record<string, string> })
    return null
  }

  const city = raw.city?.trim()
  if (!city) {
    report.skipped_hard_failure++
    report.errors.push({ row: rowIndex, reason: 'Missing city', data: raw as Record<string, string> })
    return null
  }

  const postal = normalizePostalCode(raw.postal_code ?? '')
  if (!postal) {
    report.skipped_hard_failure++
    report.errors.push({ row: rowIndex, reason: `Invalid postal_code: "${raw.postal_code}"`, data: raw as Record<string, string> })
    return null
  }

  return {
    accreditation_number: acc,
    company_name: name,
    address_line_1: address,
    city: titleCase(city),
    postal_code: postal,
    phone: normalizePhone(raw.phone ?? ''),
    fax: normalizePhone(raw.fax ?? ''),
    status: 'prospect',
  }
}

// ── Upsert ──────────────────────────────────────────────────────────────────
// On conflict: update non-CRM fields only — preserve status, lat, lng, logs
async function upsertBatch(batch: ValidRow[]): Promise<void> {
  const { error } = await supabase.from('pharmacies').upsert(batch, {
    onConflict: 'accreditation_number',
    ignoreDuplicates: false,
  })

  if (error) throw new Error(`Supabase upsert error: ${error.message}`)
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`❌  CSV file not found: ${CSV_PATH}`)
    console.error('    Pass the path as an argument: npx tsx scripts/import-csv.ts "path/to/OCPSearch.csv"')
    process.exit(1)
  }

  console.log(`📂  Reading: ${CSV_PATH}`)

  const report: ImportReport = {
    total_rows: 0,
    imported: 0,
    skipped_hard_failure: 0,
    upserted_existing: 0,
    inserted_new: 0,
    errors: [],
  }

  // Read file and strip any non-CSV prefix lines (e.g. stray `}` from export tools)
  const rawContent = fs.readFileSync(CSV_PATH, 'utf-8').replace(/^\uFEFF/, '') // strip BOM
  const lines = rawContent.split(/\r?\n/)

  // Find the header line — first line containing a comma that looks like CSV headers
  let headerLineIndex = -1
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const normalized = normalizeHeader(lines[i].split(',')[0])
    if (normalized === 'accreditation_number' || normalized === 'accreditation number') {
      headerLineIndex = i
      break
    }
  }

  if (headerLineIndex === -1) {
    console.error('❌  Could not find CSV header row in first 10 lines. Expected "Accreditation_Number" as first column.')
    process.exit(1)
  }

  const csvData = lines.slice(headerLineIndex).join('\n')
  console.log(`⏭️   Skipped ${headerLineIndex} non-CSV line(s) before headers`)

  // Parse CSV
  const records: RawRow[] = await new Promise((resolve, reject) => {
    parse(
      csvData,
      {
        columns: (headers: string[]) => headers.map(normalizeHeader).map((h) => HEADER_MAP[h] ?? `_ignore_${h}`),
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
        relax_quotes: true,
      },
      (err, data) => {
        if (err) reject(err)
        else resolve(data as RawRow[])
      },
    )
  })

  console.log(`📊  ${records.length} rows parsed from CSV`)
  report.total_rows = records.length

  // Validate and collect valid rows
  const validRows: ValidRow[] = []
  records.forEach((raw, i) => {
    const valid = validateRow(raw, i + 2, report) // +2 = 1-indexed + skip header
    if (valid) validRows.push(valid)
  })

  const failCount = report.skipped_hard_failure
  console.log(`✅  ${validRows.length} valid rows  |  ❌  ${failCount} hard failures`)

  if (failCount > 0) {
    console.log('\n  Hard failures (first 10):')
    report.errors.slice(0, 10).forEach((e) =>
      console.log(`    Row ${e.row}: ${e.reason}`)
    )
    if (report.errors.length > 10) {
      console.log(`    … and ${report.errors.length - 10} more. See import-report.json for full list.`)
    }
  }

  // Upsert in batches
  console.log(`\n🔄  Upserting ${validRows.length} rows in batches of ${UPSERT_BATCH_SIZE}…`)
  const batches = []
  for (let i = 0; i < validRows.length; i += UPSERT_BATCH_SIZE) {
    batches.push(validRows.slice(i, i + UPSERT_BATCH_SIZE))
  }

  let done = 0
  for (const batch of batches) {
    await upsertBatch(batch)
    done += batch.length
    process.stdout.write(`\r  ${done}/${validRows.length}`)
  }
  console.log('\n')

  report.imported = validRows.length

  // Write import report
  const reportPath = path.join(process.cwd(), 'import-report.json')
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
  console.log(`📋  Import report written to: import-report.json`)
  console.log(`\n🎉  Done! ${report.imported} pharmacies upserted.`)
  console.log(`    Next step: npx tsx scripts/geocode.ts`)
}

main().catch((err) => {
  console.error('❌  Unexpected error:', err)
  process.exit(1)
})
