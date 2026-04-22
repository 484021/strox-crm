'use client'

import { useState, useEffect } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { usePharmacyList, PharmacyListRow, LIST_PAGE_SIZE } from '@/hooks/use-pharmacy-list'
import { useUser } from '@/lib/user-context'
import { PharmacyStatus } from '@/lib/types'
import { STATUS_LABELS, STATUS_BADGE_VARIANTS } from '@/lib/constants'
import { StatusFilter } from '@/components/map/status-filter'
import { PharmacyDetailPanel } from '@/components/pharmacy/pharmacy-detail-panel'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'

type SortField = 'company_name' | 'city' | 'status' | 'updated_at'

function SortIcon({ field, active, dir }: { field: string; active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return <ChevronsUpDown className="inline-block h-3.5 w-3.5 ml-1 opacity-40" />
  return dir === 'asc'
    ? <ChevronUp className="inline-block h-3.5 w-3.5 ml-1" />
    : <ChevronDown className="inline-block h-3.5 w-3.5 ml-1" />
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function ListClient() {
  const { email } = useUser()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<PharmacyStatus[]>([])
  const [sortField, setSortField] = useState<SortField>('company_name')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Reset page on filter/sort change
  useEffect(() => { setPage(0) }, [statusFilter, sortField, sortDir])

  const { data, isFetching } = usePharmacyList({ search, statusFilter, sortField, sortDir, page })
  const rows = data?.rows ?? []
  const total = data?.count ?? 0
  const totalPages = Math.ceil(total / LIST_PAGE_SIZE)

  function handleSort(field: SortField) {
    if (field === sortField) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  const columns: { key: SortField; label: string; className?: string }[] = [
    { key: 'company_name', label: 'Pharmacy' },
    { key: 'city', label: 'City', className: 'hidden sm:table-cell' },
    { key: 'status', label: 'Status', className: 'hidden md:table-cell' },
    { key: 'updated_at', label: 'Last Updated', className: 'hidden lg:table-cell' },
  ]

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main list area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center gap-3 px-4 py-2 border-b bg-background flex-shrink-0 flex-wrap">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search pharmacy or city…"
              className="pl-8 pr-3 h-8 w-56 text-sm rounded-md border border-input bg-background shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <StatusFilter activeFilters={statusFilter} onChange={setStatusFilter} />
          <span className="ml-auto text-xs text-muted-foreground whitespace-nowrap">
            {isFetching ? 'Loading…' : `${total.toLocaleString()} pharmacies`}
          </span>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader>
              <tr className="border-b bg-muted/30">
                {columns.map((col) => (
                  <TableHead
                    key={col.key}
                    className={`cursor-pointer select-none ${col.className ?? ''}`}
                    onClick={() => handleSort(col.key)}
                  >
                    {col.label}
                    <SortIcon field={col.key} active={sortField === col.key} dir={sortDir} />
                  </TableHead>
                ))}
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {rows.map((row: PharmacyListRow) => (
                <TableRow
                  key={row.id}
                  data-state={selectedId === row.id ? 'selected' : undefined}
                  onClick={() => setSelectedId(row.id)}
                >
                  <TableCell className="font-medium max-w-[200px] truncate">
                    {row.company_name}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {row.city ?? '—'}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE_VARIANTS[row.status]}`}>
                      {STATUS_LABELS[row.status]}
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground text-xs">
                    {formatDate(row.updated_at)}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground text-xs">
                    {row.phone ?? '—'}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && !isFetching && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No pharmacies found.
                  </td>
                </tr>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-2 border-t bg-background flex-shrink-0">
          <span className="text-xs text-muted-foreground">
            Page {totalPages === 0 ? 0 : page + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="flex items-center justify-center w-8 h-8 rounded-md border disabled:opacity-40 hover:bg-muted transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="flex items-center justify-center w-8 h-8 rounded-md border disabled:opacity-40 hover:bg-muted transition-colors"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Detail panel */}
      {selectedId && (
        <div className="w-[420px] flex-shrink-0 border-l overflow-hidden">
          <PharmacyDetailPanel
            pharmacyId={selectedId}
            userEmail={email}
            onClose={() => setSelectedId(null)}
          />
        </div>
      )}
    </div>
  )
}
