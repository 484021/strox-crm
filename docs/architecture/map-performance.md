# Map Performance — STROX CRM

> Strategy for rendering and querying ~6,582 pharmacy records on a Mapbox GL JS map without degrading user experience. Read before making any change to the map data-fetching or clustering logic.

---

## Performance Targets

| Metric | Target | Measurement Method |
| :--- | :--- | :--- |
| Initial map load (interactive) | < 3 s on standard broadband | Chrome DevTools + Lighthouse |
| Viewport pan / zoom re-render | < 200 ms | React DevTools Profiler |
| Status / filter change | < 500 ms UI update | React DevTools Profiler |
| Pharmacy detail panel open | < 1 s | Network tab (Supabase query time) |
| Memory (full dataset loaded) | < 150 MB browser heap | Chrome Memory tab |

---

## Core Strategy: Viewport-Driven + Supercluster

### Why Not Load Everything at Once

Loading all 6,582 records in one request:
- Sends a large JSON payload on every page load.
- Forces Mapbox to render thousands of DOM elements.
- Prevents any future scaling beyond MVP dataset size.

### Approach

1. **Viewport-driven fetching:** The map queries Supabase only for pharmacies within the current map bounding box (plus a ~20% buffer to avoid edge flicker on small pans).
2. **Supercluster clustering:** Cluster nearby markers client-side using [Supercluster](https://github.com/mapbox/supercluster). At low zoom levels, clusters show a count badge. At high zoom levels (≥ 14), individual markers are shown.
3. **Stable query keys:** TanStack Query caches viewport results by bounding box + status filter. Pan/zoom within cached bounds does not re-fetch.

---

## Viewport Query Design

### Supabase Query (pseudo-code)

```typescript
// Fetch pharmacies within bounding box
const { data } = await supabase
  .from('pharmacies')
  .select('id, company_name, status, latitude, longitude')
  .not('latitude', 'is', null)
  .gte('latitude', bounds.south)
  .lte('latitude', bounds.north)
  .gte('longitude', bounds.west)
  .lte('longitude', bounds.east)
  .in('status', activeStatusFilters);   // MVP status multi-select
```

**Selected columns for map pins:** Only `id`, `company_name`, `status`, `latitude`, `longitude` — not the full record. Full record is fetched only when the detail panel opens.

### Bounding Box Buffer

Expand the visible bounding box by ~20% before querying to avoid re-fetching on small pans:

```typescript
const BUFFER = 0.2; // 20% buffer
const buffered = {
  north: bounds.north + (bounds.north - bounds.south) * BUFFER,
  south: bounds.south - (bounds.north - bounds.south) * BUFFER,
  east:  bounds.east  + (bounds.east  - bounds.west)  * BUFFER,
  west:  bounds.west  - (bounds.east  - bounds.west)  * BUFFER,
};
```

### Query Debounce

Debounce viewport-change events by **300 ms** before triggering a new Supabase query. This prevents excessive queries during fast pan/zoom.

---

## Supercluster Configuration

```typescript
import Supercluster from 'supercluster';

const cluster = new Supercluster({
  radius: 60,       // pixel radius for clustering
  maxZoom: 16,      // stop clustering at zoom 16 (show individual pins)
  minZoom: 5,       // minimum zoom to display clusters
  minPoints: 2,     // minimum points to form a cluster
});
```

### Zoom-Level Behavior

| Zoom Level | Behavior |
| :--- | :--- |
| 5–9 | Aggressive clustering. Large clusters covering cities/regions. |
| 10–13 | Moderate clustering. Neighborhood-level clusters visible. |
| 14–16 | Light clustering. Most individual pharmacy pins visible. |
| 17+ | No clustering. All individual pins shown. |

### Cluster Marker Rendering

- Cluster marker: circle with count badge. Color derived from the most-represented status in the cluster.
- Individual marker: color-coded by `pharmacy_status` (see `prd.md §3`).
- Cluster click: zoom in to expand cluster (use `cluster.getClusterExpansionZoom()`).

---

## Database Index Support

These indexes support the viewport query pattern — ensure they exist (see [docs/data/schema.md](../data/schema.md)):

```sql
-- Composite index for bounding box queries
CREATE INDEX idx_pharmacies_coords ON pharmacies (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- Status filter
CREATE INDEX idx_pharmacies_status ON pharmacies (status);
```

---

## What Not to Do

| Anti-pattern | Why Forbidden |
| :--- | :--- |
| Fetch all 6,500+ records in one request | Payload size + render performance |
| Render all records as individual Mapbox markers without clustering | DOM performance collapses at high record counts |
| Skip the bounding box buffer | Marker flicker on every small pan |
| Remove the query debounce | Excessive Supabase queries on fast interactions |
| Switch from Mapbox GL JS to a canvas-free renderer | Mapbox WebGL is required for this data density |
| Swap Supercluster for a server-side clustering approach without benchmarking | Adds latency without clear benefit at this scale |

---

## Validation

Before launching Phase 2, validate all performance targets with the full production dataset:

1. Load map in Chrome with DevTools network throttling set to "Fast 3G".
2. Measure time from page load to interactive state.
3. Pan map across Ontario — measure re-render time in React DevTools Profiler.
4. Apply status filter — measure state update time.
5. Open pharmacy detail panel — measure Supabase query time in Network tab.

Document results in the Phase 4 launch checklist.
