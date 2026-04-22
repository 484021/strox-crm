import { PharmacyStatus } from './types'

// ─── Map Configuration ───────────────────────────────────────────────────────
export const MAP_DEFAULT_CENTER: [number, number] = [-79.3832, 43.6532] // Toronto, Ontario
export const MAP_DEFAULT_ZOOM = 8
export const MAP_MIN_ZOOM = 5
export const MAP_MAX_ZOOM = 18

// Viewport query buffer — expand bounds by 20% to reduce empty-edge reloads
export const VIEWPORT_BUFFER_FACTOR = 0.2

// Debounce map move events before triggering data refetch (ms)
export const MAP_QUERY_DEBOUNCE_MS = 300

// ─── Supercluster Configuration ──────────────────────────────────────────────
// See docs/architecture/map-performance.md
export const CLUSTER_RADIUS = 60
export const CLUSTER_MAX_ZOOM = 16
export const CLUSTER_MIN_POINTS = 2

// ─── Status Display ──────────────────────────────────────────────────────────
export const STATUS_LABELS: Record<PharmacyStatus, string> = {
  prospect: 'Prospect',
  contacted: 'Contacted',
  onboarding: 'Onboarding',
  client: 'Client',
  inactive: 'Inactive',
}

// Map pin colors — presentation-only; do not couple to business logic
export const STATUS_COLORS: Record<PharmacyStatus, string> = {
  prospect: '#6366f1',   // indigo
  contacted: '#f59e0b',  // amber
  onboarding: '#3b82f6', // blue
  client: '#22c55e',     // green
  inactive: '#6b7280',   // gray
}

export const STATUS_BADGE_VARIANTS: Record<PharmacyStatus, string> = {
  prospect: 'bg-indigo-100 text-indigo-800',
  contacted: 'bg-amber-100 text-amber-800',
  onboarding: 'bg-blue-100 text-blue-800',
  client: 'bg-green-100 text-green-800',
  inactive: 'bg-gray-100 text-gray-600',
}

// ─── Query Configuration ─────────────────────────────────────────────────────
export const MAP_PINS_STALE_TIME = 60_000       // 60s
export const PHARMACY_DETAIL_STALE_TIME = 30_000 // 30s
export const INTERACTION_LOGS_PAGE_SIZE = 20

// ─── Session ─────────────────────────────────────────────────────────────────
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60 // 8 hours (sliding)

// ─── Interaction Log Body ────────────────────────────────────────────────────
export const INTERACTION_BODY_MAX_LENGTH = 2000
