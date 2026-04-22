'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { PharmacyStatus, ALLOWED_TRANSITIONS } from '@/lib/types'
import { useToast } from '@/hooks/use-toast'

interface UpdateStatusPayload {
  pharmacyId: string
  currentStatus: PharmacyStatus
  newStatus: PharmacyStatus
}

export function useUpdatePharmacyStatus() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async ({ pharmacyId, currentStatus, newStatus }: UpdateStatusPayload) => {
      // Client-side transition guard (server RLS + trigger is the real enforcement)
      const allowed = ALLOWED_TRANSITIONS[currentStatus]
      if (!allowed.includes(newStatus)) {
        throw new Error(
          `Invalid transition: ${currentStatus} → ${newStatus}`,
        )
      }

      const { error } = await supabase
        .from('pharmacies')
        .update({ status: newStatus })
        .eq('id', pharmacyId)

      if (error) throw error
    },

    onMutate: async ({ pharmacyId, newStatus }) => {
      // Optimistic update — cancel any in-flight refetches
      await queryClient.cancelQueries({ queryKey: ['pharmacies', 'detail', pharmacyId] })
      await queryClient.cancelQueries({ queryKey: ['pharmacies', 'map'] })

      const previousDetail = queryClient.getQueryData(['pharmacies', 'detail', pharmacyId])

      queryClient.setQueryData(
        ['pharmacies', 'detail', pharmacyId],
        (old: { status: PharmacyStatus } | undefined) => old ? { ...old, status: newStatus } : old,
      )

      return { previousDetail }
    },

    onError: (error, { pharmacyId }, context) => {
      // Roll back optimistic update
      if (context?.previousDetail) {
        queryClient.setQueryData(
          ['pharmacies', 'detail', pharmacyId],
          context.previousDetail,
        )
      }
      toast({
        variant: 'destructive',
        title: 'Status update failed',
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    },

    onSuccess: (_, { pharmacyId }) => {
      // Invalidate all affected caches
      queryClient.invalidateQueries({ queryKey: ['pharmacies', 'detail', pharmacyId] })
      queryClient.invalidateQueries({ queryKey: ['pharmacies', 'map'] })
      queryClient.invalidateQueries({ queryKey: ['interaction_logs', pharmacyId] })

      toast({ title: 'Status updated' })
    },
  })
}
