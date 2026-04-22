'use client'

import { InteractionLog, InteractionType } from '@/lib/types'
import { Phone, Mail, MapPin, FileText, RefreshCw } from 'lucide-react'

const TYPE_ICONS: Record<InteractionType, React.ElementType> = {
  call: Phone,
  email: Mail,
  visit: MapPin,
  note: FileText,
  status_change: RefreshCw,
}

const TYPE_LABELS: Record<InteractionType, string> = {
  call: 'Call',
  email: 'Email',
  visit: 'Visit',
  note: 'Note',
  status_change: 'Status changed',
}

interface InteractionLogListProps {
  logs: InteractionLog[]
  isLoading: boolean
}

export function InteractionLogList({ logs, isLoading }: InteractionLogListProps) {
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading history…</p>
  }

  if (logs.length === 0) {
    return <p className="text-sm text-muted-foreground">No interactions logged yet.</p>
  }

  return (
    <ul className="space-y-3">
      {logs.map((log) => {
        const Icon = TYPE_ICONS[log.type]
        const isStatusChange = log.type === 'status_change'
        let bodyText = log.body

        // Pretty-print JSON body for status_change entries
        if (isStatusChange) {
          try {
            const parsed = JSON.parse(log.body)
            bodyText = `${parsed.from} → ${parsed.to}`
          } catch {
            bodyText = log.body
          }
        }

        return (
          <li key={log.id} className="flex gap-3 text-sm">
            <div className="mt-0.5 flex-shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-center">
              <Icon className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{TYPE_LABELS[log.type]}</span>
                <time
                  className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0"
                  dateTime={log.created_at}
                  title={new Date(log.created_at).toLocaleString()}
                >
                  {formatRelativeDate(log.created_at)}
                </time>
              </div>
              <p className="text-muted-foreground mt-0.5 break-words">{bodyText}</p>
              <p className="text-xs text-muted-foreground/70 mt-0.5">{log.author}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays}d ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`
  return date.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })
}
