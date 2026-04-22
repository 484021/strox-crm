'use client'

import { PharmacyStatus, PHARMACY_STATUSES } from '@/lib/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/lib/constants'
import { Button } from '@/components/ui/button'

interface StatusFilterProps {
  activeFilters: PharmacyStatus[]
  onChange: (filters: PharmacyStatus[]) => void
}

export function StatusFilter({ activeFilters, onChange }: StatusFilterProps) {
  function toggle(status: PharmacyStatus) {
    if (activeFilters.includes(status)) {
      onChange(activeFilters.filter((s) => s !== status))
    } else {
      onChange([...activeFilters, status])
    }
  }

  function clearAll() {
    onChange([])
  }

  const allSelected = activeFilters.length === 0

  return (
    <div className="flex flex-wrap gap-2 items-center">
      <Button
        variant={allSelected ? 'default' : 'outline'}
        size="sm"
        onClick={clearAll}
        className="text-xs"
      >
        All
      </Button>

      {PHARMACY_STATUSES.map((status) => {
        const active = activeFilters.includes(status)
        return (
          <button
            key={status}
            onClick={() => toggle(status)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              active
                ? 'text-white border-transparent shadow-sm'
                : 'bg-background border-border text-muted-foreground hover:text-foreground'
            }`}
            style={active ? { backgroundColor: STATUS_COLORS[status], borderColor: STATUS_COLORS[status] } : {}}
            aria-pressed={active}
          >
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: active ? 'white' : STATUS_COLORS[status] }}
            />
            {STATUS_LABELS[status]}
          </button>
        )
      })}
    </div>
  )
}
