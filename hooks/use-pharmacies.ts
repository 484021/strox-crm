'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { MAP_PINS_STALE_TIME, VIEWPORT_BUFFER_FACTOR } from '@/lib/constants'
import { PharmacyPin, PharmacyStatus, ViewportBounds, PHARMACY_STATUSES } from '@/lib/types'

function bufferBounds(bounds: ViewportBounds): ViewportBounds {
  const latDelta = (bounds.north - bounds.south) * VIEWPORT_BUFFER_FACTOR
  const lngDelta = (bounds.east - bounds.west) * VIEWPORT_BUFFER_FACTOR
  return {
    north: bounds.north + latDelta,
    south: bounds.south - latDelta,
    east: bounds.east + lngDelta,
    west: bounds.west - lngDelta,
  }
}

export function usePharmacies(
  bounds: ViewportBounds | null,
  statusFilter: PharmacyStatus[],
) {
  const supabase = createClient()

  return useQuery<PharmacyPin[]>({
    queryKey: ['pharmacies', 'map', bounds, statusFilter],
    queryFn: async () => {
      if (!bounds) return []

      const buffered = bufferBounds(bounds)
      const statuses = statusFilter.length > 0 ? statusFilter : PHARMACY_STATUSES

      const { data, error } = await supabase
        .from('pharmacies')
        .select('id, company_name, status, latitude, longitude')
        .not('latitude', 'is', null)
        .not('longitude', 'is', null)
        .gte('latitude', buffered.south)
        .lte('latitude', buffered.north)
        .gte('longitude', buffered.west)
        .lte('longitude', buffered.east)
        .in('status', statuses)

      if (error) throw error
      return (data ?? []) as PharmacyPin[]
    },
    staleTime: MAP_PINS_STALE_TIME,
    enabled: bounds !== null,
  })
}
