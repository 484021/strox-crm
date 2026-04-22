'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { PharmacyStatus } from '@/lib/types'
import { useUser } from '@/lib/user-context'
import { StatusFilter } from '@/components/map/status-filter'
import { PharmacyDetailPanel } from '@/components/pharmacy/pharmacy-detail-panel'

// Dynamic import avoids SSR issues with mapbox-gl (uses browser APIs)
const MapView = dynamic(
  () => import('@/components/map/map-view').then((m) => m.MapView),
  { ssr: false, loading: () => <div className="flex-1 bg-muted animate-pulse" /> },
)

export function DashboardClient() {
  const { email } = useUser()
  const [statusFilter, setStatusFilter] = useState<PharmacyStatus[]>([])
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string | null>(null)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Filter bar */}
      <div className="flex items-center px-4 py-2 border-b bg-background gap-3 z-10 flex-shrink-0">
        <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">Filter:</span>
        <StatusFilter activeFilters={statusFilter} onChange={setStatusFilter} />
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Map */}
        <div className="flex-1 relative">
          <MapView
            statusFilter={statusFilter}
            onSelectPharmacy={(id) => setSelectedPharmacyId(id)}
          />
        </div>

        {/* Detail panel — slide in from right */}
        {selectedPharmacyId && (
          <div className="w-[420px] flex-shrink-0 border-l overflow-hidden">
            <PharmacyDetailPanel
              pharmacyId={selectedPharmacyId}
              userEmail={email}
              onClose={() => setSelectedPharmacyId(null)}
            />
          </div>
        )}
      </div>
    </div>
  )
}
