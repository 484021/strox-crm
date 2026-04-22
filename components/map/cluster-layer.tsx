'use client'

import { useMemo, useCallback } from 'react'
import { Marker, useMap } from 'react-map-gl'
import Supercluster from 'supercluster'
import { PharmacyPin } from '@/lib/types'
import { STATUS_COLORS, CLUSTER_RADIUS, CLUSTER_MAX_ZOOM, CLUSTER_MIN_POINTS } from '@/lib/constants'

interface ClusterLayerProps {
  pins: PharmacyPin[]
  onSelectPharmacy: (id: string) => void
}

interface ClusterProperties {
  cluster: true
  cluster_id: number
  point_count: number
}

interface PharmacyProperties {
  cluster?: false
  pharmacyId: string
  status: PharmacyPin['status']
  name: string
}

type AnyProperties = ClusterProperties | PharmacyProperties

export function ClusterLayer({ pins, onSelectPharmacy }: ClusterLayerProps) {
  const { current: map } = useMap()

  const supercluster = useMemo(() => {
    const sc = new Supercluster<PharmacyProperties>({
      radius: CLUSTER_RADIUS,
      maxZoom: CLUSTER_MAX_ZOOM,
      minPoints: CLUSTER_MIN_POINTS,
    })

    const points: Supercluster.PointFeature<PharmacyProperties>[] = pins
      .filter((p) => p.latitude != null && p.longitude != null)
      .map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
        properties: { cluster: false, pharmacyId: p.id, status: p.status, name: p.company_name },
      }))

    sc.load(points)
    return sc
  }, [pins])

  const clusters = useMemo(() => {
    if (!map) return []
    const zoom = Math.floor(map.getZoom())
    const bounds = map.getBounds()
    if (!bounds) return []

    return supercluster.getClusters(
      [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
      zoom,
    ) as Supercluster.ClusterFeature<AnyProperties>[]
  }, [map, supercluster])

  const handleClusterClick = useCallback(
    (clusterId: number, lng: number, lat: number) => {
      const expansionZoom = supercluster.getClusterExpansionZoom(clusterId)
      map?.flyTo({ center: [lng, lat], zoom: expansionZoom, duration: 500 })
    },
    [map, supercluster],
  )

  return (
    <>
      {clusters.map((cluster) => {
        const [lng, lat] = cluster.geometry.coordinates
        const props = cluster.properties as AnyProperties

        if ('cluster' in props && props.cluster) {
          const { cluster_id, point_count } = props as ClusterProperties
          const size = Math.min(20 + (point_count / pins.length) * 40, 60)

          return (
            <Marker key={`cluster-${cluster_id}`} longitude={lng} latitude={lat}>
              <button
                aria-label={`Cluster of ${point_count} pharmacies`}
                onClick={() => handleClusterClick(cluster_id, lng, lat)}
                style={{ width: size, height: size }}
                className="rounded-full bg-primary/80 text-primary-foreground text-xs font-semibold flex items-center justify-center shadow-md border-2 border-white hover:scale-110 transition-transform"
              >
                {point_count}
              </button>
            </Marker>
          )
        }

        const { pharmacyId, status, name } = props as PharmacyProperties
        const color = STATUS_COLORS[status]

        return (
          <Marker key={pharmacyId} longitude={lng} latitude={lat}>
            <button
              aria-label={name}
              onClick={() => onSelectPharmacy(pharmacyId)}
              style={{ color }}
              className="hover:scale-125 transition-transform"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
                <circle cx="9" cy="9" r="7" stroke="white" strokeWidth="2" />
              </svg>
            </button>
          </Marker>
        )
      })}
    </>
  )
}
