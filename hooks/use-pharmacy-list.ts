'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { PharmacyStatus, PHARMACY_STATUSES } from '@/lib/types'

export const LIST_PAGE_SIZE = 25

export interface PharmacyListRow {
  id: string
  accreditation_number: string
  company_name: string
  city: string | null
  postal_code: string | null
  phone: string | null
  status: PharmacyStatus
  updated_at: string
}

export interface PharmacyListResult {
  rows: PharmacyListRow[]
  count: number
}

interface UsePharmacyListParams {
  search: string
  statusFilter: PharmacyStatus[]
  sortField: keyof PharmacyListRow
  sortDir: 'asc' | 'desc'
  page: number
}

export function usePharmacyList({
  search,
  statusFilter,
  sortField,
  sortDir,
  page,
}: UsePharmacyListParams) {
  const supabase = createClient()

  return useQuery<PharmacyListResult>({
    queryKey: ['pharmacies', 'list', search, statusFilter, sortField, sortDir, page],
    queryFn: async () => {
      let query = supabase
        .from('pharmacies')
        .select(
          'id, accreditation_number, company_name, city, postal_code, phone, status, updated_at',
          { count: 'exact' },
        )

      if (search.trim()) {
        query = query.or(
          `company_name.ilike.%${search.trim()}%,city.ilike.%${search.trim()}%`,
        )
      }

      const statuses = statusFilter.length > 0 ? statusFilter : PHARMACY_STATUSES
      query = query.in('status', statuses)

      query = query
        .order(sortField as string, { ascending: sortDir === 'asc' })
        .range(page * LIST_PAGE_SIZE, (page + 1) * LIST_PAGE_SIZE - 1)

      const { data, count, error } = await query
      if (error) throw error

      return {
        rows: (data ?? []) as PharmacyListRow[],
        count: count ?? 0,
      }
    },
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  })
}
