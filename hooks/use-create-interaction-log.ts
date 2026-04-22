'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { InteractionType, MANUAL_INTERACTION_TYPES } from '@/lib/types'
import { INTERACTION_BODY_MAX_LENGTH } from '@/lib/constants'
import { useToast } from '@/hooks/use-toast'

interface CreateLogPayload {
  pharmacyId: string
  type: InteractionType
  body: string
  authorEmail: string
}

export function useCreateInteractionLog() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async ({ pharmacyId, type, body, authorEmail }: CreateLogPayload) => {
      // Validation (boundary guards — not user-visible logic)
      if (!MANUAL_INTERACTION_TYPES.includes(type)) {
        throw new Error(`Type '${type}' cannot be created manually.`)
      }
      if (!body.trim()) {
        throw new Error('Log body cannot be empty.')
      }
      if (body.length > INTERACTION_BODY_MAX_LENGTH) {
        throw new Error(`Log body exceeds ${INTERACTION_BODY_MAX_LENGTH} characters.`)
      }
      if (!authorEmail) {
        throw new Error('Author could not be resolved from session.')
      }

      const { error } = await supabase.from('interaction_logs').insert({
        pharmacy_id: pharmacyId,
        type,
        body: body.trim(),
        author: authorEmail, // set from auth session — never user-supplied
      })

      if (error) throw error
    },

    onSuccess: (_, { pharmacyId }) => {
      queryClient.invalidateQueries({ queryKey: ['interaction_logs', pharmacyId] })
      toast({ title: 'Interaction logged' })
    },

    onError: (error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to save log',
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    },
  })
}
