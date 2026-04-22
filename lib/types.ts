// ─── Canonical Status Enum ──────────────────────────────────────────────────
// Locked by ADR 0001. Never add synonyms. See docs/architecture/adr/0001-status-taxonomy.md
export type PharmacyStatus = 'prospect' | 'contacted' | 'onboarding' | 'client' | 'inactive'

export const PHARMACY_STATUSES: PharmacyStatus[] = [
  'prospect',
  'contacted',
  'onboarding',
  'client',
  'inactive',
]

// ─── Interaction Type Enum ───────────────────────────────────────────────────
export type InteractionType = 'call' | 'email' | 'visit' | 'note' | 'status_change'

export const MANUAL_INTERACTION_TYPES: InteractionType[] = ['call', 'email', 'visit', 'note']

// ─── Map Pin (minimal projection — viewport query) ───────────────────────────
export interface PharmacyPin {
  id: string
  company_name: string
  status: PharmacyStatus
  latitude: number
  longitude: number
}

// ─── Full Pharmacy Record (detail panel) ─────────────────────────────────────
export interface PharmacyDetail {
  id: string
  accreditation_number: string
  company_name: string
  address_line_1: string | null
  city: string | null
  postal_code: string | null
  phone: string | null
  fax: string | null
  status: PharmacyStatus
  latitude: number | null
  longitude: number | null
  geocode_confidence: number | null
  created_at: string
  updated_at: string
}

// ─── Interaction Log ─────────────────────────────────────────────────────────
export interface InteractionLog {
  id: string
  pharmacy_id: string
  author: string
  type: InteractionType
  body: string
  created_at: string
}

// ─── Map Viewport Bounds ─────────────────────────────────────────────────────
export interface ViewportBounds {
  north: number
  south: number
  east: number
  west: number
}

// ─── Allowed Status Transitions ──────────────────────────────────────────────
// See docs/product/workflows.md
export const ALLOWED_TRANSITIONS: Record<PharmacyStatus, PharmacyStatus[]> = {
  prospect: ['contacted', 'inactive'],
  contacted: ['onboarding', 'inactive'],
  onboarding: ['client', 'inactive'],
  client: ['inactive'],
  inactive: ['prospect'],
}
