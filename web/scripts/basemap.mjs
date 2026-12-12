// Run from web with node scripts/basemap.mjs <directory of source extracts>.
// Inputs described in README. Both outputs are local, including for offline walks.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'

const read = (file) => readFileSync(join(process.argv[2], file))
const groups = new Map()
const features = []
function add(kind, type, coordinates, name) {
  if (name) {
    features.push({ type: 'Feature', properties: { kind, name }, geometry: { type, coordinates } })
    return
  }
  if (!groups.has(kind)) {
    const geometry = { type: 'Multi' + type, coordinates: [] }
    features.push({ type: 'Feature', properties: { kind }, geometry })
    groups.set(kind, geometry)
  }
  groups.get(kind).coordinates.push(coordinates)
}
function save(file) {
  const data = { type: 'FeatureCollection', attribution: '© OpenStreetMap contributors, ODbL 1.0', features }
  writeFileSync(
    'public/map/' + file + '.geojson',
    JSON.stringify(data, (_, v) => (typeof v === 'number' ? +v.toFixed(file === 'city' ? 5 : 6) : v)),
  )
  groups.clear()
  features.length = 0
}
const { elements } = JSON.parse(read('museum.json'))
const nodes = new Map(elements.filter((n) => n.type === 'node').map((n) => [n.id, [n.lon, n.lat]]))
for (const way of elements) {
  if (way.type !== 'way' || !way.tags) continue
  const t = way.tags
  const points = way.nodes.map((id) => nodes.get(id))
  if (t.highway) {
    const kind = ['primary', 'secondary', 'trunk'].includes(t.highway)
      ? 'main'
      : ['steps', 'path', 'footway', 'pedestrian', 'cycleway'].includes(t.highway)
        ? 'path'
        : t.highway === 'service'
          ? 'lane'
          : 'road'
    const name = t['name:en'] || t.name
    add(
      kind,
      'LineString',
      points,
      kind === 'path' || kind === 'lane' || !name?.match(/^[ -~]+$/) ? undefined : name,
    )
  } else if (points[0] === points.at(-1) && points.length > 3) {
    const kind = t.building
      ? 'building'
      : t.tourism === 'zoo'
        ? 'zoo'
        : t.natural === 'wood'
          ? 'wood'
          : t.natural === 'water' || t.leisure === 'swimming_pool'
            ? 'water'
            : ['garden', 'park', 'pitch', 'stadium'].includes(t.leisure) || t.landuse === 'grass'
              ? 'park'
              : null
    if (kind) add(kind, 'Polygon', [points])
  }
}
save('quarter')

function cityKind(layer, type) {
  switch (layer) {
    case 'place':
      return ['town', 'suburb', 'city'].includes(type) ? 'district' : null
    case 'landuse':
      if (type === 'residential') return 'residential'
      return ['stadium', 'park', 'zoo'].includes(type) ? 'park' : null
    case 'landcover':
      return ['wood', 'grass'].includes(type) ? 'wood' : null
    case 'transportation':
      if (['motorway', 'trunk', 'primary'].includes(type)) return 'main'
      if (type === 'rail') return 'rail'
      return type === 'minor' ? 'lane' : 'road'
    default:
      return layer
  }
}

for (let x = 2919; x <= 2925; x++)
  for (let y = 1948; y <= 1953; y++) {
    const { layers } = new VectorTile(new PbfReader(read(x + '-' + y + '.pbf')))
    for (const key of ['water', 'waterway', 'landcover', 'landuse', 'transportation', 'place']) {
      const layer = layers[key]
      for (let i = 0; i < (layer?.length || 0); i++) {
        const f = layer.feature(i)
        const p = f.properties
        const kind = cityKind(key, p.class)
        if (!kind || (kind === 'lane' && (x < 2922 || x > 2924 || y === 1948 || y === 1953))) continue
        const name = p['name:en'] || p.name
        if (kind === 'district' && !name?.match(/^[ -~]+$/)) continue
        const { type, coordinates } = f.toGeoJSON(x, y, 12).geometry
        for (const coords of type.startsWith('Multi') ? coordinates : [coordinates])
          add(kind, type.replace('Multi', ''), coords, kind === 'district' ? name : undefined)
      }
    }
  }
save('city')
