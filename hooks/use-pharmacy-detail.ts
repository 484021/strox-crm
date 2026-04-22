'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { PHARMACY_DETAIL_STALE_TIME } from '@/lib/constants'
import { PharmacyDetail } from '@/lib/types'

export function usePharmacyDetail(pharmacyId: string | null) {
  const supabase = createClient()

  return useQuery<PharmacyDetail>({
    queryKey: ['pharmacies', 'detail', pharmacyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pharmacies')
        .select(`
          id, accreditation_number, company_name, address_line_1,
          city, postal_code, phone, fax, status,
          latitude, longitude, geocode_confidence,
          created_at, updated_at
        `)
        .eq('id', pharmacyId!)
        .single()

      if (error) throw error
      return data as PharmacyDetail
    },
    staleTime: PHARMACY_DETAIL_STALE_TIME,
    enabled: pharmacyId !== null,
  })
}
