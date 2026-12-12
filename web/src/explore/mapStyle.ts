import type { LayerSpecification, StyleSpecification, ExpressionSpecification } from 'maplibre-gl'
import { DEFAULT_WALK_ROUTE } from './data'
import { CITY_MONUMENTS_3D_GEOJSON } from './trivandrumSpots'

export const land = {
  residential: '#eeeae0',
  zoo: '#c6e1b7',
  park: '#c6e3bb',
  wood: '#a4d3ac',
  water: '#a5d7e7',
  building: '#dcd6c9',
}
export const street = { path: 2.6, lane: 5, road: 8, main: 14 }
export const paper = '#f3f0e8'
export const trail = '#087769'
const city = 'city'
const local = 'quarter'
const byKind = (kind: string): ExpressionSpecification => ['==', ['get', 'kind'], kind]
const round = { 'line-cap': 'round', 'line-join': 'round' } as const
function fill(source: string, kind: keyof typeof land): LayerSpecification {
  return {
    id: source + kind,
    type: 'fill',
    source,
    filter: byKind(kind),
    paint: { 'fill-color': land[kind], 'fill-outline-color': kind === 'building' ? '#ccc6b9' : land[kind] },
  }
}
function road(source: string, kind: keyof typeof street, caseLine = false): LayerSpecification {
  const width = street[kind]
  const localWidth: ExpressionSpecification = [
    'interpolate',
    ['exponential', 1.6],
    ['zoom'],
    13,
    1,
    17,
    width,
    20,
    width * 4,
  ]
  const cityWidth: ExpressionSpecification =
    kind === 'lane'
      ? ['interpolate', ['linear'], ['zoom'], 11, 0.4, 14, 1.7, 17, 4]
      : [
          'interpolate',
          ['linear'],
          ['zoom'],
          9,
          0.65,
          12,
          kind === 'main' ? 3.8 : 1.6,
          16,
          kind === 'main' ? 8 : 4,
        ]
  return {
    id: source + kind + (caseLine ? '-edge' : ''),
    type: 'line',
    source,
    filter: byKind(kind),
    layout: round,
    paint: {
      'line-color': caseLine ? '#cfcaba' : kind === 'path' ? '#fbfaed' : '#fff',
      'line-width': caseLine ? 1 : source === local ? localWidth : cityWidth,
      'line-gap-width': caseLine ? localWidth : 0,

      'line-opacity': caseLine
        ? 0.68
        : source === city && kind === 'lane'
          ? ['interpolate', ['linear'], ['zoom'], 10.5, 0, 12, 1]
          : 1,
    },
  }
}
const labelFont = ['Manrope Variable', 'Arial']
const labelPaint = { 'text-color': '#606b65', 'text-halo-color': '#fffffff2', 'text-halo-width': 1.6 }

const baseLayers: LayerSpecification[] = [
  fill(city, 'residential'),
  fill(city, 'park'),
  fill(city, 'wood'),
  fill(city, 'water'),
  {
    id: 'river',
    source: city,
    type: 'line',
    filter: byKind('waterway'),
    paint: { 'line-color': land.water, 'line-width': 3 },
  },
  {
    id: 'rail',
    source: city,
    type: 'line',
    filter: byKind('rail'),
    paint: { 'line-color': '#bcbab0', 'line-width': 1.4, 'line-dasharray': [4, 2] },
  },
  road(city, 'lane'),
  road(city, 'road'),
  road(city, 'main'),
  {
    id: 'districts',
    source: city,
    type: 'symbol',
    filter: byKind('district'),
    maxzoom: 15,
    layout: { 'text-field': ['get', 'name'], 'text-font': labelFont, 'text-size': 12, 'text-padding': 18 },
    paint: labelPaint,
  },
  { id: 'paper', source: 'extent', type: 'fill', minzoom: 14, paint: { 'fill-color': paper } },
  fill(local, 'zoo'),
  fill(local, 'park'),
  fill(local, 'wood'),
  fill(local, 'water'),
  fill(local, 'building'),
  road(local, 'road', true),
  road(local, 'main', true),
  road(local, 'path'),
  road(local, 'lane'),
  road(local, 'road'),
  road(local, 'main'),
  {
    id: 'streets',
    type: 'symbol',
    source: local,
    minzoom: 14.5,
    filter: ['has', 'name'],
    layout: {
      'symbol-placement': 'line',
      'text-field': ['get', 'name'],
      'text-font': labelFont,
      'text-size': 12,
      'text-letter-spacing': 0.04,
      'symbol-spacing': 290,
    },
    paint: labelPaint,
  },
  {
    id: 'landmarks',
    type: 'symbol',
    source: 'labels',
    minzoom: 15,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': labelFont,
      'text-size': 12,
      'text-padding': 15,
      'text-letter-spacing': 0.04,
      'text-max-width': 11,
    },
    paint: { ...labelPaint, 'text-color': '#416b51', 'text-halo-color': '#f3faeabf' },
  },
]
export const baseIds = baseLayers.map((layer) => layer.id)
const labels: [string, number, number][] = [
  ['Trivandrum Zoo', 76.95376, 8.51132],
  ['Botanical Garden', 76.95425, 8.50961],
  ['Rose Garden', 76.95629, 8.50987],
  ['Observatory Hill', 76.95812, 8.50842],
  ['Nishagandhi Theatre', 76.95728, 8.51132],
  ['Museum Junction', 76.95671, 8.50904],
  ['Public Office Complex', 76.95542, 8.50777],
  ['Sooryakanthi Theatre', 76.95722, 8.51189],
  ['Natural History Museum', 76.95665, 8.5102],
]
export function mapStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      quarter: { type: 'geojson', data: '/map/quarter.geojson', maxzoom: 18 },
      city: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, maxzoom: 13 },
      extent: {
        type: 'geojson',
        data: {
          type: 'Polygon',
          coordinates: [
            [
              [76.949, 8.502],
              [76.965, 8.502],
              [76.965, 8.518],
              [76.949, 8.518],
              [76.949, 8.502],
            ],
          ],
        },
      },
      labels: {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: labels.map(([name, lng, lat]) => ({
            type: 'Feature',
            properties: { name },
            geometry: { type: 'Point', coordinates: [lng, lat] },
          })),
        },
      },
      walkRoute: { type: 'geojson', data: DEFAULT_WALK_ROUTE },
      cityMonuments: { type: 'geojson', data: CITY_MONUMENTS_3D_GEOJSON },
    },
    layers: [
      { id: 'base', type: 'background', paint: { 'background-color': paper } },
      ...baseLayers.map((layer) =>
        'source' in layer && layer.source === local ? { ...layer, minzoom: layer.minzoom ?? 14 } : layer,
      ),
      {
        id: 'walk-border',
        type: 'line',
        source: 'walkRoute',
        layout: round,
        paint: { 'line-color': '#fff', 'line-width': 8 },
      },
      {
        id: 'walk-trail',
        type: 'line',
        source: 'walkRoute',
        layout: round,
        paint: { 'line-color': trail, 'line-width': 4.5, 'line-dasharray': [1.6, 1.8] },
      },
      {
        id: 'cityMonuments',
        source: 'cityMonuments',
        type: 'fill-extrusion',
        minzoom: 17.5,
        paint: {
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-color': ['get', 'color'],
        },
      },
    ],
  }
}
