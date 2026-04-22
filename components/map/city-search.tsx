'use client'

import { useState, useEffect, useRef } from 'react'
import { Search } from 'lucide-react'

interface Suggestion {
  id: string
  place_name: string
  center: [number, number] // [lng, lat]
}

interface CitySearchProps {
  onSelect: (lng: number, lat: number) => void
}

export function CitySearch({ onSelect }: CitySearchProps) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (query.trim().length < 2) {
      setSuggestions([])
      setOpen(false)
      return
    }

    debounceRef.current = setTimeout(async () => {
      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
      if (!token) return

      try {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?country=CA&types=place,district&proximity=-79.38,43.65&limit=5&access_token=${token}`,
        )
        if (!res.ok) return
        const json = await res.json()
        setSuggestions(
          (json.features ?? []).map((f: { id: string; place_name: string; center: [number, number] }) => ({
            id: f.id,
            place_name: f.place_name,
            center: f.center,
          })),
        )
        setOpen(true)
      } catch {
        // silently ignore network errors on search
      }
    }, 400)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query])

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function handleSelect(s: Suggestion) {
    onSelect(s.center[0], s.center[1])
    setQuery(s.place_name.split(',')[0]) // show just city name
    setOpen(false)
    setSuggestions([])
  }

  return (
    <div ref={containerRef} className="relative w-64">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search city…"
          className="w-full pl-8 pr-3 h-8 text-sm rounded-md border border-input bg-background shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      {open && suggestions.length > 0 && (
        <ul className="absolute top-full mt-1 left-0 w-full bg-background border rounded-md shadow-md z-50 overflow-hidden text-sm">
          {suggestions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => handleSelect(s)}
                className="w-full text-left px-3 py-2 hover:bg-muted truncate"
              >
                {s.place_name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
