'use client'

import { usePipelineStats } from '@/hooks/use-pipeline-stats'
import { STATUS_LABELS, STATUS_COLORS, STATUS_BADGE_VARIANTS } from '@/lib/constants'
import { PHARMACY_STATUSES, InteractionType } from '@/lib/types'

const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  call: 'Call',
  email: 'Email',
  visit: 'Visit',
  note: 'Note',
  status_change: 'Status Change',
}

const INTERACTION_TYPE_COLORS: Record<InteractionType, string> = {
  call: 'bg-blue-100 text-blue-700',
  email: 'bg-purple-100 text-purple-700',
  visit: 'bg-orange-100 text-orange-700',
  note: 'bg-gray-100 text-gray-600',
  status_change: 'bg-green-100 text-green-700',
}

// Canonical pipeline order for funnel display
const FUNNEL_ORDER: typeof PHARMACY_STATUSES[number][] = [
  'prospect', 'contacted', 'onboarding', 'client', 'inactive',
]

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function truncate(str: string, max = 80): string {
  return str.length > max ? str.slice(0, max) + '…' : str
}

export function AnalyticsClient() {
  const { data, isLoading, isError } = usePipelineStats()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        Loading analytics…
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-destructive">
        Failed to load analytics. Please refresh.
      </div>
    )
  }

  const { statusCounts, total, recentActivity } = data

  const countByStatus = Object.fromEntries(statusCounts.map((s) => [s.status, s.count])) as Record<
    typeof PHARMACY_STATUSES[number],
    number
  >

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-5xl mx-auto px-6 py-6 space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-xl font-semibold">Pipeline Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {total.toLocaleString()} total pharmacies
          </p>
        </div>

        {/* Status cards */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Status Breakdown
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {FUNNEL_ORDER.map((status) => {
              const count = countByStatus[status] ?? 0
              const pct = total > 0 ? ((count / total) * 100).toFixed(1) : '0.0'
              return (
                <div
                  key={status}
                  className="rounded-lg border bg-card p-4 space-y-1 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[status] }}
                    />
                    <span className="text-xs font-medium text-muted-foreground truncate">
                      {STATUS_LABELS[status]}
                    </span>
                  </div>
                  <p className="text-2xl font-bold tabular-nums">{count.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">{pct}% of total</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Pipeline funnel */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Pipeline Funnel
          </h2>
          <div className="rounded-lg border bg-card p-5 space-y-3 shadow-sm">
            {FUNNEL_ORDER.map((status) => {
              const count = countByStatus[status] ?? 0
              const pct = total > 0 ? (count / total) * 100 : 0
              return (
                <div key={status} className="space-y-1">
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-medium">{STATUS_LABELS[status]}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {count.toLocaleString()} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: STATUS_COLORS[status],
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Recent activity */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Recent Activity
          </h2>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <div className="rounded-lg border bg-card shadow-sm divide-y">
              {recentActivity.map((item) => (
                <div key={item.id} className="flex items-start gap-3 px-4 py-3">
                  <span
                    className={`mt-0.5 inline-block text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${INTERACTION_TYPE_COLORS[item.type]}`}
                  >
                    {INTERACTION_TYPE_LABELS[item.type]}
                  </span>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-sm font-medium truncate">
                      {item.pharmacies?.[0]?.company_name ?? 'Unknown Pharmacy'}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {truncate(item.body)}
                    </p>
                  </div>
                  <div className="flex-shrink-0 text-right space-y-0.5">
                    <p className="text-xs text-muted-foreground">{relativeTime(item.created_at)}</p>
                    <p className="text-xs text-muted-foreground">{item.author}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
