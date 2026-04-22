'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { PharmacyStatus, PHARMACY_STATUSES, InteractionType } from '@/lib/types'

export interface StatusCount {
  status: PharmacyStatus
  count: number
}

export interface RecentActivityItem {
  id: string
  type: InteractionType
  body: string
  created_at: string
  author: string
  pharmacy_id: string
  pharmacies: { company_name: string }[] | null
}

export interface PipelineStats {
  statusCounts: StatusCount[]
  total: number
  recentActivity: RecentActivityItem[]
}

export function usePipelineStats() {
  const supabase = createClient()

  return useQuery<PipelineStats>({
    queryKey: ['pipeline-stats'],
    queryFn: async () => {
      // 5 parallel count queries — one per status
      const countResults = await Promise.all(
        PHARMACY_STATUSES.map(async (status) => {
          const { count } = await supabase
            .from('pharmacies')
            .select('id', { count: 'exact', head: true })
            .eq('status', status)
          return { status, count: count ?? 0 }
        }),
      )

      const total = countResults.reduce((sum, r) => sum + r.count, 0)

      // Recent activity — last 20 logs with pharmacy name
      const { data: activity, error } = await supabase
        .from('interaction_logs')
        .select('id, type, body, created_at, author, pharmacy_id, pharmacies(company_name)')
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) throw error

      return {
        statusCounts: countResults,
        total,
        recentActivity: (activity ?? []) as RecentActivityItem[],
      }
    },
    staleTime: 60_000,
  })
}
