'use client'

import { useCallback, useRef, useState } from 'react'
import Map, { type MapRef, NavigationControl } from 'react-map-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { usePharmacies } from '@/hooks/use-pharmacies'
import { PharmacyStatus, ViewportBounds } from '@/lib/types'
import {
  MAP_DEFAULT_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_MIN_ZOOM,
  MAP_MAX_ZOOM,
  MAP_QUERY_DEBOUNCE_MS,
} from '@/lib/constants'
import { ClusterLayer } from './cluster-layer'
import { CitySearch } from './city-search'

interface MapViewProps {
  statusFilter: PharmacyStatus[]
  onSelectPharmacy: (id: string) => void
}

export function MapView({ statusFilter, onSelectPharmacy }: MapViewProps) {
  const mapRef = useRef<MapRef>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [bounds, setBounds] = useState<ViewportBounds | null>(null)

  const { data: pins = [], isError } = usePharmacies(bounds, statusFilter)

  const updateBounds = useCallback(() => {
    const map = mapRef.current
    if (!map) return

    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      const b = map.getBounds()
      if (!b) return
      setBounds({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      })
    }, MAP_QUERY_DEBOUNCE_MS)
  }, [])

  return (
    <div className="relative w-full h-full">
      {isError && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-destructive text-destructive-foreground text-sm px-4 py-2 rounded-md shadow">
          Failed to load pharmacies. Please refresh.
        </div>
      )}

      <Map
        ref={mapRef}
        mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
        initialViewState={{
          longitude: MAP_DEFAULT_CENTER[0],
          latitude: MAP_DEFAULT_CENTER[1],
          zoom: MAP_DEFAULT_ZOOM,
        }}
        minZoom={MAP_MIN_ZOOM}
        maxZoom={MAP_MAX_ZOOM}
        style={{ width: '100%', height: '100%' }}
        mapStyle="mapbox://styles/mapbox/light-v11"
        onLoad={updateBounds}
        onMoveEnd={updateBounds}
      >
        <NavigationControl position="top-right" />
        <ClusterLayer pins={pins} onSelectPharmacy={onSelectPharmacy} />
      </Map>

      {/* City search overlay */}
      <div className="absolute top-3 left-3 z-10">
        <CitySearch
          onSelect={(lng, lat) =>
            mapRef.current?.flyTo({ center: [lng, lat], zoom: 13, duration: 1200 })
          }
        />
      </div>
    </div>
  )
}
