'use client'

import { usePharmacyDetail } from '@/hooks/use-pharmacy-detail'
import { useInteractionLogs } from '@/hooks/use-interaction-logs'
import { useUpdatePharmacyStatus } from '@/hooks/use-update-pharmacy-status'
import { useCreateInteractionLog } from '@/hooks/use-create-interaction-log'
import { ALLOWED_TRANSITIONS, PharmacyStatus } from '@/lib/types'
import { STATUS_LABELS, STATUS_BADGE_VARIANTS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { InteractionLogForm } from './interaction-log-form'
import { InteractionLogList } from './interaction-log-list'
import { X, Phone, MapPin, Hash } from 'lucide-react'

interface PharmacyDetailPanelProps {
  pharmacyId: string
  onClose: () => void
  userEmail: string
}

export function PharmacyDetailPanel({ pharmacyId, onClose, userEmail }: PharmacyDetailPanelProps) {
  const { data: pharmacy, isLoading, isError } = usePharmacyDetail(pharmacyId)
  const { data: logs = [], isLoading: logsLoading } = useInteractionLogs(pharmacyId)
  const updateStatus = useUpdatePharmacyStatus()
  const createLog = useCreateInteractionLog()

  if (isLoading) {
    return (
      <PanelShell onClose={onClose}>
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          Loading…
        </div>
      </PanelShell>
    )
  }

  if (isError || !pharmacy) {
    return (
      <PanelShell onClose={onClose}>
        <div className="flex items-center justify-center h-40 text-destructive text-sm">
          Failed to load pharmacy. Please try again.
        </div>
      </PanelShell>
    )
  }

  const allowedNextStatuses = ALLOWED_TRANSITIONS[pharmacy.status]

  function handleStatusChange(value: string) {
    if (!pharmacy) return
    updateStatus.mutate({
      pharmacyId: pharmacy.id,
      currentStatus: pharmacy.status,
      newStatus: value as PharmacyStatus,
    })
  }

  function handleLogSubmit(type: string, body: string) {
    createLog.mutate({
      pharmacyId,
      type: type as Parameters<typeof createLog.mutate>[0]['type'],
      body,
      authorEmail: userEmail,
    })
  }

  return (
    <PanelShell onClose={onClose}>
      {/* Header */}
      <div className="p-6 border-b space-y-1">
        <h2 className="text-lg font-semibold leading-tight">{pharmacy.company_name}</h2>
        <span
          className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${STATUS_BADGE_VARIANTS[pharmacy.status]}`}
        >
          {STATUS_LABELS[pharmacy.status]}
        </span>
      </div>

      <ScrollArea className="flex-1 overflow-auto">
        <div className="p-6 space-y-6">
          {/* Details */}
          <section className="space-y-3">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Details</h3>
            <ul className="space-y-2 text-sm">
              {pharmacy.accreditation_number && (
                <li className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-muted-foreground">Accreditation:</span>
                  <span className="font-mono">{pharmacy.accreditation_number}</span>
                </li>
              )}
              {pharmacy.phone && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <a href={`tel:${pharmacy.phone}`} className="hover:underline">{pharmacy.phone}</a>
                </li>
              )}
              {(pharmacy.address_line_1 || pharmacy.city) && (
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                  <span>
                    {pharmacy.address_line_1 && <span>{pharmacy.address_line_1}, </span>}
                    {pharmacy.city && <span>{pharmacy.city}</span>}
                    {pharmacy.postal_code && <span> {pharmacy.postal_code}</span>}
                  </span>
                </li>
              )}
            </ul>
          </section>

          {/* Status transition */}
          {allowedNextStatuses.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Change Status</h3>
              <Select onValueChange={handleStatusChange} disabled={updateStatus.isPending}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Move to…" />
                </SelectTrigger>
                <SelectContent>
                  {allowedNextStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </section>
          )}

          {/* Log form */}
          <section className="space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Log Interaction</h3>
            <InteractionLogForm onSubmit={handleLogSubmit} isLoading={createLog.isPending} />
          </section>

          {/* Log history */}
          <section className="space-y-2">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">History</h3>
            <InteractionLogList logs={logs} isLoading={logsLoading} />
          </section>
        </div>
      </ScrollArea>
    </PanelShell>
  )
}

function PanelShell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="flex flex-col h-full w-full bg-background border-l shadow-xl">
      <div className="flex items-center justify-end px-4 pt-4">
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close panel">
          <X className="h-4 w-4" />
        </Button>
      </div>
      {children}
    </div>
  )
}
