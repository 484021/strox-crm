'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { INTERACTION_LOGS_PAGE_SIZE } from '@/lib/constants'
import { InteractionLog } from '@/lib/types'

export function useInteractionLogs(pharmacyId: string | null, page = 0) {
  const supabase = createClient()
  const PAGE_SIZE = INTERACTION_LOGS_PAGE_SIZE

  return useQuery<InteractionLog[]>({
    queryKey: ['interaction_logs', pharmacyId, page],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('interaction_logs')
        .select('id, author, type, body, created_at')
        .eq('pharmacy_id', pharmacyId!)
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)

      if (error) throw error
      return (data ?? []) as InteractionLog[]
    },
    enabled: pharmacyId !== null,
  })
}
