import { emitHuman, type HumanBuilder } from './humanModel'
import { ZOO_ENTRANCE } from './trivandrumSpots'
import type { ZooAudioId } from './zooAudio'

export const ZOO_ORIGIN = { lng: 76.955, lat: 8.5115 } as const
export const ZOO_STRIDE = 18

const EARTH_CIRC = 40075016.68557849
const mercX = (lng: number) => (180 + lng) / 360
const mercY = (lat: number) =>
  (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360
const ORIGIN_X = mercX(ZOO_ORIGIN.lng)
const ORIGIN_Y = mercY(ZOO_ORIGIN.lat)
const MERCATOR_UNIT = 1 / (EARTH_CIRC * Math.cos((ZOO_ORIGIN.lat * Math.PI) / 180))

/** Converts WGS84 coordinates into local Zoo meters (+x East, +y South) matching MapLibre's Mercator units. */
export function lngLatToZooMeters(lng: number, lat: number): [number, number] {
  return [(mercX(lng) - ORIGIN_X) / MERCATOR_UNIT, (mercY(lat) - ORIGIN_Y) / MERCATOR_UNIT]
}

export type AnimalSpecies =
  | 'macaque'
  | 'nilgiri_langur'
  | 'aviary'
  | 'sloth_bear'
  | 'lion'
  | 'emu'
  | 'rhino'
  | 'hippo'
  | 'spotted_deer'
  | 'gaur'
  | 'blackbuck'
  | 'leopard'
  | 'tiger'
  | 'crocodile'
  | 'butterfly'
  | 'ostrich'
  | 'swan'
  | 'sambar'
  | 'otter'
  | 'peafowl'
  | 'hyena'
  | 'common_langur'

export interface ZooMapExhibit {
  index: number
  audioId: ZooAudioId
  name: string
  species: AnimalSpecies
  lng: number
  lat: number
  roam: [number, number]
  viewerLng: number
  viewerLat: number
  pathTan: number
  faceAngle: number
  fenceRadius?: [number, number]
  pool?: [number, number, number]
}

// Calibrated directly against quarter.geojson zoo paddocks and adjacent OSM footpaths.
export const ZOO_EXHIBITS: readonly ZooMapExhibit[] = [
  {
    index: 0,
    audioId: 'macaque',
    name: 'Lion-tailed macaque',
    species: 'macaque',
    lng: 76.95432,
    lat: 8.51015,
    roam: [3.6, 2.2],
    viewerLng: 76.954281,
    viewerLat: 8.51021,
    pathTan: -0.59,
    faceAngle: 0.99,
    fenceRadius: [6.8, 4.6],
  },
  {
    index: 1,
    audioId: 'nilgiri-langur',
    name: 'Nilgiri langur',
    species: 'nilgiri_langur',
    lng: 76.954,
    lat: 8.51042,
    roam: [5.5, 4.0],
    viewerLng: 76.953685,
    viewerLat: 8.51047,
    pathTan: -0.93,
    faceAngle: 0.16,
    fenceRadius: [10, 8],
  },
  {
    index: 2,
    audioId: 'aviary',
    name: 'Aquatic aviary',
    species: 'aviary',
    lng: 76.95408,
    lat: 8.51082,
    roam: [6.5, 4.5],
    viewerLng: 76.953787,
    viewerLat: 8.510845,
    pathTan: -1.49,
    faceAngle: 0.08,
    fenceRadius: [12, 9],
    pool: [10.5, 7.5, 0],
  },
  {
    index: 3,
    audioId: 'sloth-bear',
    name: 'Sloth bear',
    species: 'sloth_bear',
    lng: 76.95472,
    lat: 8.51122,
    roam: [4.5, 4.5],
    viewerLng: 76.954554,
    viewerLat: 8.511187,
    pathTan: -1.77,
    faceAngle: -0.2,
    fenceRadius: [10.2, 9.5],
  },
  {
    index: 4,
    audioId: 'lion',
    name: 'Lion',
    species: 'lion',
    lng: 76.95478,
    lat: 8.51148,
    roam: [7.0, 5.0],
    viewerLng: 76.95478,
    viewerLat: 8.511716,
    pathTan: -1.14,
    faceAngle: 1.57,
    fenceRadius: [13.5, 10.5],
  },
  {
    index: 5,
    audioId: 'emu',
    name: 'Emu',
    species: 'emu',
    lng: 76.95472,
    lat: 8.51215,
    roam: [4.8, 5.5],
    viewerLng: 76.954704,
    viewerLat: 8.512299,
    pathTan: -0.11,
    faceAngle: 1.46,
    fenceRadius: [10.5, 11.2],
  },
  {
    index: 6,
    audioId: 'rhino',
    name: 'Rhino',
    species: 'rhino',
    lng: 76.95402,
    lat: 8.51338,
    roam: [7.5, 4.5],
    viewerLng: 76.954024,
    viewerLat: 8.5131,
    pathTan: -0.34,
    faceAngle: -1.59,
    fenceRadius: [14, 9.5],
  },
  {
    index: 7,
    audioId: 'hippo',
    name: 'Hippo',
    species: 'hippo',
    lng: 76.95472,
    lat: 8.51302,
    roam: [6.5, 4.5],
    viewerLng: 76.954453,
    viewerLat: 8.512879,
    pathTan: -2.05,
    faceAngle: -0.49,
    fenceRadius: [12.5, 9.5],
    pool: [7.5, 5.2, -2.5],
  },
  {
    index: 8,
    audioId: 'spotted-deer',
    name: 'Spotted deer',
    species: 'spotted_deer',
    lng: 76.95535,
    lat: 8.5131,
    roam: [8.0, 5.5],
    viewerLng: 76.955304,
    viewerLat: 8.513333,
    pathTan: -0.19,
    faceAngle: 1.38,
    fenceRadius: [15, 11],
  },
  {
    index: 9,
    audioId: 'gaur',
    name: 'Gaur',
    species: 'gaur',
    lng: 76.95522,
    lat: 8.51272,
    roam: [6.0, 5.0],
    viewerLng: 76.955266,
    viewerLat: 8.512567,
    pathTan: 2.85,
    faceAngle: -1.86,
    fenceRadius: [12, 10],
  },
  {
    index: 10,
    audioId: 'blackbuck',
    name: 'Blackbuck',
    species: 'blackbuck',
    lng: 76.95588,
    lat: 8.51262,
    roam: [8.5, 6.5],
    viewerLng: 76.955676,
    viewerLat: 8.51287,
    pathTan: 1.98,
    faceAngle: 0.89,
    fenceRadius: [15, 12],
  },
  {
    index: 11,
    audioId: 'leopard',
    name: 'Leopard',
    species: 'leopard',
    lng: 76.95531,
    lat: 8.51178,
    roam: [5.0, 4.0],
    viewerLng: 76.95516,
    viewerLat: 8.51188,
    pathTan: -1.05,
    faceAngle: 0.65,
    fenceRadius: [10.8, 8.8],
  },
  {
    index: 12,
    audioId: 'tiger',
    name: 'Tiger',
    species: 'tiger',
    lng: 76.95575,
    lat: 8.51188,
    roam: [7.5, 5.5],
    viewerLng: 76.9558,
    viewerLat: 8.51226,
    pathTan: -0.22,
    faceAngle: 1.72,
    fenceRadius: [14.5, 11.5],
  },
  {
    index: 13,
    audioId: 'crocodile',
    name: 'Crocodiles',
    species: 'crocodile',
    lng: 76.95542,
    lat: 8.51155,
    roam: [4.5, 3.0],
    viewerLng: 76.955166,
    viewerLat: 8.511838,
    pathTan: -0.17,
    faceAngle: 0.85,
    fenceRadius: [11, 8.5],
    pool: [8.5, 5.5, 1.5],
  },
  {
    index: 14,
    audioId: 'butterfly',
    name: 'Butterfly park',
    species: 'butterfly',
    lng: 76.95577,
    lat: 8.51092,
    roam: [4.0, 3.5],
    viewerLng: 76.955709,
    viewerLat: 8.510914,
    pathTan: -1.67,
    faceAngle: -0.1,
  },
  {
    index: 15,
    audioId: 'ostrich',
    name: 'Ostrich',
    species: 'ostrich',
    lng: 76.95567,
    lat: 8.51065,
    roam: [4.0, 3.0],
    viewerLng: 76.955619,
    viewerLat: 8.510653,
    pathTan: 1.63,
    faceAngle: 0.06,
    fenceRadius: [8, 6.5],
  },
]

export interface ExtraZooHabitat {
  audioId: ZooAudioId
  name: string
  species: AnimalSpecies
  lng: number
  lat: number
  roam: [number, number]
  fenceRadius?: [number, number]
  pool?: [number, number, number]
}

// New additional animals placed in real Zoo Lake and paddocks from the visitor board.
export const ZOO_EXTRA_HABITATS: readonly ExtraZooHabitat[] = [
  {
    audioId: 'swan',
    name: 'Zoo lake swans',
    species: 'swan',
    lng: 76.95406,
    lat: 8.51232,
    roam: [8.5, 16.0],
  },
  {
    audioId: 'sambar',
    name: 'Sambar deer',
    species: 'sambar',
    lng: 76.95516,
    lat: 8.51351,
    roam: [5.0, 3.2],
    fenceRadius: [9.5, 6.5],
  },
  {
    audioId: 'otter',
    name: 'Asian otters',
    species: 'otter',
    lng: 76.95428,
    lat: 8.51116,
    roam: [4.0, 3.0],
    fenceRadius: [7.5, 6],
    pool: [5.5, 4.0, 0],
  },
  {
    audioId: 'peafowl',
    name: 'Indian peafowl',
    species: 'peafowl',
    lng: 76.95598,
    lat: 8.51084,
    roam: [3.0, 2.2],
    fenceRadius: [7, 5.8],
  },
  {
    audioId: 'hyena',
    name: 'Striped hyena',
    species: 'hyena',
    lng: 76.95615,
    lat: 8.51172,
    roam: [5.0, 4.0],
    fenceRadius: [9, 7.5],
  },
  {
    audioId: 'common-langur',
    name: 'Common langur',
    species: 'common_langur',
    lng: 76.95365,
    lat: 8.50966,
    roam: [5.0, 3.5],
    fenceRadius: [9, 6.5],
  },
]

// 36 footpath segments sampled from quarter.geojson lanes and paths inside the Zoo.
export const ZOO_STROLL_SEGMENTS: readonly [number, number, number, number][] = [
  [76.95552, 8.510314, -2.103, 4.2],
  [76.955081, 8.5103, 2.743, 4.2],
  [76.954491, 8.51003, 2.652, 4.2],
  [76.953876, 8.509461, 1.959, 4.2],
  [76.953436, 8.509405, -2.1, 4.0],
  [76.953565, 8.510191, -0.94, 4.2],
  [76.953676, 8.510534, -1.709, 4.2],
  [76.953823, 8.511021, -1.117, 4.2],
  [76.954243, 8.511311, -0.489, 4.1],
  [76.953462, 8.509576, -0.914, 3.9],
  [76.953824, 8.509944, -0.811, 3.9],
  [76.954299, 8.510222, -0.586, 4.2],
  [76.954538, 8.510571, -1.205, 4.2],
  [76.954541, 8.511254, -1.767, 4.2],
  [76.954433, 8.511836, -1.606, 4.2],
  [76.954747, 8.512339, -1.004, 3.9],
  [76.954397, 8.512937, -2.374, 4.2],
  [76.954041, 8.513037, -2.964, 4.2],
  [76.954271, 8.513113, -0.294, 3.4],
  [76.954638, 8.51343, -0.518, 4.2],
  [76.955116, 8.513303, 0.267, 3.5],
  [76.955531, 8.513341, 0.431, 3.5],
  [76.955697, 8.512916, 1.984, 4.2],
  [76.955333, 8.512587, 2.846, 4.2],
  [76.955287, 8.512176, -0.101, 4.2],
  [76.95594, 8.512205, 0.116, 4.2],
  [76.95633, 8.511927, 0.795, 4.2],
  [76.956345, 8.511461, 1.633, 4.2],
  [76.95626, 8.511086, 1.99, 3.7],
  [76.956008, 8.51068, 2.533, 4.2],
  [76.955608, 8.510485, 2.577, 4.2],
  [76.955123, 8.513616, 0.681, 4.2],
  [76.95548, 8.513413, 1.096, 4.2],
  [76.955069, 8.511845, 0.354, 4.0],
  [76.955824, 8.510673, -2.235, 4.2],
  [76.955697, 8.511094, -1.498, 4.2],
]

export const MAX_VIEWERS_PER_EXHIBIT = 6
export const MAX_ZOO_STROLLERS = ZOO_STROLL_SEGMENTS.length

export interface ZooMeshData {
  vertices: Float32Array
  baseEnd: number
  strollerEnds: number[]
  exhibitRanges: Array<{ start: number; perVisitor: number[] }>
}

type Pt = [number, number, number]
const TAU = Math.PI * 2

export function buildZooMesh(): ZooMeshData {
  const vertices: number[] = []
  let cx = 0
  let cy = 0
  let baseYaw = 0
  let speed = 0
  let phase = 0
  let roamRx = 0
  let roamRy = 0
  let swing = 0
  let mode = 0

  function setPose(
    x: number,
    y: number,
    yaw: number,
    spd: number,
    ph: number,
    rx: number,
    ry: number,
    m: number,
  ) {
    cx = x
    cy = y
    baseYaw = yaw
    speed = spd
    phase = ph
    roamRx = rx
    roamRy = ry
    mode = m
  }

  function pushVert(p: Pt, r: number, g: number, b: number, nx: number, ny: number, nz: number, sw: number) {
    vertices.push(
      p[0],
      p[1],
      p[2],
      r,
      g,
      b,
      nx,
      ny,
      nz,
      cx,
      cy,
      baseYaw,
      speed,
      phase,
      roamRx,
      roamRy,
      sw,
      mode,
    )
  }

  function tri(a: Pt, b: Pt, c: Pt, color: number, n: Pt, light = 1, sw = swing) {
    const r = ((color >> 16) * light) / 255
    const g = (((color >> 8) & 255) * light) / 255
    const bl = ((color & 255) * light) / 255
    pushVert(a, r, g, bl, n[0], n[1], n[2], sw)
    pushVert(b, r, g, bl, n[0], n[1], n[2], sw)
    pushVert(c, r, g, bl, n[0], n[1], n[2], sw)
  }

  function face(pts: Pt[], color: number, light = 1, normal: Pt = [0, 0, 0], jointAnchor?: number) {
    const r = ((color >> 16) * light) / 255
    const g = (((color >> 8) & 255) * light) / 255
    const bl = ((color & 255) * light) / 255
    for (let i = 2; i < pts.length; i++) {
      for (const p of [pts[0], pts[i - 1], pts[i]]) {
        const sw =
          jointAnchor !== undefined && swing
            ? swing * Math.min(1, Math.max(0, 1 - (p[2] + jointAnchor - 0.33) / Math.abs(swing)))
            : swing
        pushVert(p, r, g, bl, normal[0], normal[1], normal[2], sw)
      }
    }
  }

  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
    unlit = false,
    jointAnchor?: number,
  ) {
    const X = x + w / 2
    const Y = y + d / 2
    const a = x - w / 2
    const b = y - d / 2
    const t = z + h
    face([[a, b, t], [X, b, t], [X, Y, t], [a, Y, t]], color, 1.09, unlit ? [0, 0, 0] : [0, 0, 1], jointAnchor)
    if (!h) return
    face([[a, Y, z], [X, Y, z], [X, Y, t], [a, Y, t]], color, 0.96, unlit ? [0, 0, 0] : [0, 1, 0], jointAnchor)
    face([[a, b, z], [X, b, z], [X, b, t], [a, b, t]], color, 0.72, unlit ? [0, 0, 0] : [0, -1, 0], jointAnchor)
    face([[X, b, z], [X, Y, z], [X, Y, t], [X, b, t]], color, 0.76, unlit ? [0, 0, 0] : [1, 0, 0], jointAnchor)
    face([[a, b, z], [a, Y, z], [a, Y, t], [a, b, t]], color, 1.02, unlit ? [0, 0, 0] : [-1, 0, 0], jointAnchor)
  }

  function round(
    x: number,
    y: number,
    z: number,
    r: number,
    top: number,
    h: number,
    color: number,
    n = 10,
    ratio = 1,
    unlit = false,
    jointAnchor?: number,
  ) {
    const point = (a: number, s: number, height: number): Pt => [
      x + s * Math.cos(a),
      y + s * Math.sin(a) * ratio,
      height,
    ]
    const cap: Pt[] = []
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n
      const b = (TAU * (i + 1)) / n
      const c = point(a, top, z + h)
      cap.push(c)
      if (h) {
        const mid = (a + b) / 2
        face(
          [point(a, r, z), point(b, r, z), point(b, top, z + h), c],
          color,
          0.87 + 0.18 * Math.sin(a - 0.8),
          unlit ? [0, 0, 0] : [Math.cos(mid), Math.sin(mid), 0.12],
          jointAnchor,
        )
      }
    }
    if (top) face(cap, color, 1.05, unlit ? [0, 0, 0] : [0, 0, 1], jointAnchor)
  }

  function ellipsoid(
    ex: number,
    ey: number,
    ez: number,
    rx: number,
    ry: number,
    rz: number,
    color: number,
    segU = 8,
    segV = 5,
    tiltY = 0,
    sw = swing,
  ) {
    const ct = Math.cos(tiltY)
    const st = Math.sin(tiltY)
    const r = (color >> 16) / 255
    const g = ((color >> 8) & 255) / 255
    const b = (color & 255) / 255
    const pt = (u: number, v: number): [Pt, Pt] => {
      const phi = (u * TAU) / segU
      const theta = (v * Math.PI) / segV - Math.PI / 2
      const cp = Math.cos(phi)
      const sp = Math.sin(phi)
      const ct0 = Math.cos(theta)
      const st0 = Math.sin(theta)
      const lx = ct0 * cp * rx
      const ly = ct0 * sp * ry
      const lz = st0 * rz
      const nx0 = (ct0 * cp) / (rx || 1)
      const ny0 = (ct0 * sp) / (ry || 1)
      const nz0 = st0 / (rz || 1)
      const nLen = Math.hypot(nx0, ny0, nz0) || 1
      const nx = nx0 / nLen
      const ny = ny0 / nLen
      const nz = nz0 / nLen
      return [
        [ex + lx * ct + lz * st, ey + ly, ez - lx * st + lz * ct],
        [nx * ct + nz * st, ny, -nx * st + nz * ct],
      ]
    }
    for (let u = 0; u < segU; u++) {
      for (let v = 0; v < segV; v++) {
        const [p00, n00] = pt(u, v)
        const [p10, n10] = pt(u + 1, v)
        const [p01, n01] = pt(u, v + 1)
        const [p11, n11] = pt(u + 1, v + 1)
        if (v > 0) {
          pushVert(p00, r, g, b, n00[0], n00[1], n00[2], sw)
          pushVert(p10, r, g, b, n10[0], n10[1], n10[2], sw)
          pushVert(p01, r, g, b, n01[0], n01[1], n01[2], sw)
        }
        if (v < segV - 1) {
          pushVert(p10, r, g, b, n10[0], n10[1], n10[2], sw)
          pushVert(p11, r, g, b, n11[0], n11[1], n11[2], sw)
          pushVert(p01, r, g, b, n01[0], n01[1], n01[2], sw)
        }
      }
    }
  }

  function shadow(rx: number, ry: number, color = 0x89ab72) {
    swing = 0
    round(0, 0, 0.04, 0, rx, 0, color, 8, ry / (rx || 1), true)
  }

  function addFence(lng: number, lat: number, rx: number, ry: number) {
    const [mx, my] = lngLatToZooMeters(lng, lat)
    setPose(mx, my, 0, 0, 0, 0, 0, 0)
    swing = 0
    const posts = 10
    for (let i = 0; i < posts; i++) {
      const a0 = (i * TAU) / posts
      const a1 = ((i + 1) * TAU) / posts
      const x0 = rx * Math.cos(a0)
      const y0 = ry * Math.sin(a0)
      const x1 = rx * Math.cos(a1)
      const y1 = ry * Math.sin(a1)
      box(x0, y0, 0.02, 0.45, 0.45, 1.5, 0x6f5136)
      const segLen = Math.hypot(x1 - x0, y1 - y0)
      const yaw = Math.atan2(y1 - y0, x1 - x0)
      const midX = (x0 + x1) / 2
      const midY = (y0 + y1) / 2
      const c = Math.cos(yaw)
      const s = Math.sin(yaw)
      const half = segLen / 2
      for (const rz of [0.62, 1.18]) {
        const hw = 0.14
        const hh = 0.2
        const ptsTop: Pt[] = [
          [midX - c * half + s * hw, midY - s * half - c * hw, rz + hh],
          [midX + c * half + s * hw, midY + s * half - c * hw, rz + hh],
          [midX + c * half - s * hw, midY + s * half + c * hw, rz + hh],
          [midX - c * half - s * hw, midY - s * half + c * hw, rz + hh],
        ]
        face(ptsTop, 0x997755, 1.05, [0, 0, 1])
        const ptsSide1: Pt[] = [
          [midX - c * half - s * hw, midY - s * half + c * hw, rz - hh],
          [midX + c * half - s * hw, midY + s * half + c * hw, rz - hh],
          [midX + c * half - s * hw, midY + s * half + c * hw, rz + hh],
          [midX - c * half - s * hw, midY - s * half + c * hw, rz + hh],
        ]
        face(ptsSide1, 0x8b6a4b, 0.9, [-s, c, 0])
      }
    }
  }

  function addPool(lng: number, lat: number, rx: number, ry: number, offsetX = 0) {
    const [mx, my] = lngLatToZooMeters(lng, lat)
    setPose(mx + offsetX, my, 0, 0, 0, 0, 0, 0)
    swing = 0
    round(0, 0, 0.06, 0, rx + 0.9, 0, 0xcab998, 12, (ry + 0.8) / (rx + 0.9), true)
    round(0, 0, 0.1, 0, rx, 0, 0x6ab9d9, 12, ry / rx, true)
  }

  function addFlowerShrubs(lng: number, lat: number) {
    const [mx, my] = lngLatToZooMeters(lng, lat)
    setPose(mx, my, 0, 0, 0, 0, 0, 0)
    swing = 0
    const spots: [number, number, number][] = [
      [-2.2, -1.4, 0xf46082],
      [2.1, -1.6, 0xfbbf24],
      [-1.8, 1.9, 0xa855f7],
      [2.4, 1.7, 0xff7b47],
      [0, 0.2, 0xf43f5e],
    ]
    for (const [sx, sy, col] of spots) {
      round(sx, sy, 0.03, 0, 1.25, 0, 0x769959, 8, 0.85, true)
      ellipsoid(sx, sy, 0.55, 1.05, 1.05, 0.7, 0x3b864f, 6, 4)
      ellipsoid(sx + 0.2, sy - 0.1, 1.08, 0.45, 0.45, 0.35, col, 6, 4)
      ellipsoid(sx - 0.35, sy + 0.25, 0.98, 0.36, 0.36, 0.3, col, 6, 4)
    }
  }

  function addRockCluster(lng: number, lat: number, dx = 0, dy = 0) {
    const [mx, my] = lngLatToZooMeters(lng, lat)
    setPose(mx + dx, my + dy, 0, 0, 0, 0, 0, 0)
    swing = 0
    ellipsoid(0, 0, 0.45, 1.9, 1.5, 0.9, 0x8d8980, 6, 4)
    ellipsoid(1.2, 0.7, 0.35, 1.2, 1.0, 0.65, 0x7a766e, 6, 4)
  }

  // ---- Animal model builders (local meters, +x forward, +z up) ----
  const BLACK = 0x221d22
  const IVORY = 0xf8e7be
  const WHITE = 0xfaf6ed

  function emitQuadruped(
    kind: AnimalSpecies,
    s: number,
    variant: number,
    coat: number,
    belly: number,
  ) {
    const stocky = kind === 'rhino' || kind === 'hippo' || kind === 'sloth_bear' || kind === 'gaur'
    const hoof = kind === 'spotted_deer' || kind === 'sambar' || kind === 'blackbuck' || kind === 'gaur'
    const slender = kind === 'spotted_deer' || kind === 'sambar' || kind === 'blackbuck' || kind === 'leopard'
    const legH = (hoof ? 1.15 : stocky ? 0.78 : 0.88) * s
    const bodyZ = legH + (stocky ? 0.38 : 0.26) * s
    const bodyRx = (stocky ? 1.12 : slender ? 1.02 : 1.06) * s
    const bodyRy = (stocky ? 0.66 : slender ? 0.38 : 0.46) * s
    const bodyRz = (stocky ? 0.64 : slender ? 0.4 : 0.47) * s
    const headX = bodyRx * 0.92 + (slender ? 0.28 : 0.14) * s
    const headZ = bodyZ + (slender ? 0.56 : stocky ? 0.08 : 0.28) * s

    shadow(bodyRx * 1.15, bodyRy * 1.1, kind === 'hippo' ? 0x5c9eb8 : 0x88aa71)

    // 4 articulated legs with diagonal gait phase
    const legR = (stocky ? 0.21 : slender ? 0.11 : 0.15) * s
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const legX = end * bodyRx * 0.62
        const legY = side * bodyRy * 0.56
        const strideWeight = side * end * 0.55 * s
        const legColor = kind === 'gaur' ? WHITE : coat
        ellipsoid(legX, legY, legH * 0.52, legR, legR, legH * 0.56, legColor, 6, 4, 0, strideWeight * 0.55)
        ellipsoid(
          legX,
          legY,
          0.1 * s,
          legR * 1.15,
          legR * 1.05,
          0.11 * s,
          hoof || kind === 'rhino' ? BLACK : coat,
          6,
          4,
          0,
          strideWeight,
        )
      }
    }

    // Torso & belly
    swing = 0
    if (kind === 'hyena') {
      ellipsoid(0.1 * s, 0, bodyZ + 0.08 * s, bodyRx * 0.95, bodyRy, bodyRz * 1.02, coat, 8, 5, -0.22)
    } else {
      ellipsoid(0, 0, bodyZ, bodyRx, bodyRy, bodyRz, coat, 8, 5)
    }
    if (belly !== coat) {
      ellipsoid(0.05 * s, 0, bodyZ - bodyRz * 0.38, bodyRx * 0.78, bodyRy * 0.76, bodyRz * 0.52, belly, 6, 4)
    }

    // Gaur shoulder ridge
    if (kind === 'gaur') {
      ellipsoid(0.32 * s, 0, bodyZ + bodyRz * 0.68, 0.56 * s, 0.42 * s, 0.36 * s, 0x2c1c16, 6, 4)
    }

    // Rhino armor folds
    if (kind === 'rhino') {
      ellipsoid(0.36 * s, 0, bodyZ + 0.06 * s, 0.24 * s, bodyRy * 1.06, bodyRz * 1.02, 0x5c6168, 6, 4)
      ellipsoid(-0.46 * s, 0, bodyZ + 0.04 * s, 0.24 * s, bodyRy * 1.06, bodyRz * 1.0, 0x5c6168, 6, 4)
    }

    // Tiger & Hyena vertical stripes, Leopard & Spotted Deer markings
    if (kind === 'tiger' || kind === 'hyena') {
      const stripeCol = kind === 'tiger' ? 0x1d1917 : 0x3b342d
      for (let k = 0; k < 5; k++) {
        const sx = (k - 2) * 0.34 * s
        for (const side of [-1, 1]) {
          ellipsoid(sx, side * bodyRy * 0.88, bodyZ + 0.06 * s, 0.07 * s, 0.11 * s, bodyRz * 0.66, stripeCol, 6, 4)
        }
      }
    }
    if (kind === 'leopard' || (kind === 'spotted_deer' && variant !== 2)) {
      const spotCol = kind === 'leopard' ? 0x2c221b : WHITE
      for (let k = 0; k < 6; k++) {
        const sx = (k - 2.5) * 0.28 * s
        for (const side of [-1, 1]) {
          ellipsoid(sx, side * bodyRy * 0.88, bodyZ + 0.14 * s, 0.09 * s, 0.08 * s, 0.09 * s, spotCol, 6, 4)
          ellipsoid(sx + 0.11 * s, side * bodyRy * 0.94, bodyZ - 0.04 * s, 0.08 * s, 0.08 * s, 0.08 * s, spotCol, 6, 4)
        }
      }
    }

    // Neck (slender deer/blackbuck/sambar)
    const headBob = 10 + 0.06 * s
    if (slender && kind !== 'leopard') {
      ellipsoid(
        bodyRx * 0.75,
        0,
        bodyZ + 0.35 * s,
        0.22 * s,
        0.2 * s,
        0.54 * s,
        coat,
        6,
        4,
        -0.44,
        headBob * 0.999,
      )
    }

    // Mane / collar
    if (kind === 'lion' && variant === 0) {
      ellipsoid(headX - 0.18 * s, 0, headZ, 0.44 * s, 0.56 * s, 0.58 * s, 0x6c3416, 8, 5, 0, headBob)
    }
    if (kind === 'sloth_bear') {
      ellipsoid(bodyRx * 0.72, 0, bodyZ - 0.06 * s, 0.25 * s, 0.44 * s, 0.32 * s, 0xf2deb8, 6, 4)
    }

    // Head + snout + ears + eyes
    const hRx = (stocky ? 0.48 : slender ? 0.34 : 0.4) * s
    const hRy = (stocky ? 0.44 : slender ? 0.26 : 0.36) * s
    const hRz = (stocky ? 0.42 : slender ? 0.28 : 0.36) * s
    ellipsoid(headX, 0, headZ, hRx, hRy, hRz, coat, 8, 5, 0, headBob)
    const snoutCol =
      kind === 'hippo'
        ? 0x9b7a84
        : kind === 'sloth_bear' || kind === 'lion' || kind === 'tiger'
          ? 0xf4e4c7
          : kind === 'blackbuck'
            ? WHITE
            : coat
    ellipsoid(
      headX + hRx * 0.85,
      0,
      headZ - 0.08 * s,
      (kind === 'hippo' ? 0.38 : 0.26) * s,
      (kind === 'hippo' ? 0.38 : 0.22) * s,
      (kind === 'hippo' ? 0.28 : 0.19) * s,
      snoutCol,
      6,
      4,
      0,
      headBob,
    )
    ellipsoid(headX + hRx * 1.24, 0, headZ - 0.03 * s, 0.1 * s, 0.12 * s, 0.09 * s, BLACK, 6, 4, 0, headBob)

    for (const side of [-1, 1]) {
      ellipsoid(
        headX - 0.12 * s,
        side * hRy * 0.78,
        headZ + hRz * 0.72,
        0.13 * s,
        0.11 * s,
        (slender ? 0.2 : 0.14) * s,
        coat,
        6,
        4,
        0,
        headBob,
      )
      ellipsoid(headX + hRx * 0.42, side * hRy * 0.78, headZ + 0.08 * s, 0.065 * s, 0.065 * s, 0.065 * s, BLACK, 6, 4, 0, headBob)
    }

    // Horns & antlers
    if (kind === 'rhino') {
      ellipsoid(headX + hRx * 0.95, 0, headZ + 0.24 * s, 0.11 * s, 0.1 * s, 0.34 * s, IVORY, 6, 4, -0.24, headBob)
      ellipsoid(headX + hRx * 0.56, 0, headZ + 0.2 * s, 0.07 * s, 0.07 * s, 0.16 * s, IVORY, 6, 4, -0.1, headBob)
    }
    if (kind === 'gaur') {
      for (const side of [-1, 1]) {
        ellipsoid(headX - 0.05 * s, side * 0.46 * s, headZ + 0.34 * s, 0.08 * s, 0.24 * s, 0.22 * s, IVORY, 6, 4, 0, headBob)
        ellipsoid(headX + 0.05 * s, side * 0.54 * s, headZ + 0.52 * s, 0.06 * s, 0.09 * s, 0.14 * s, BLACK, 6, 4, 0, headBob)
      }
    }
    if ((kind === 'spotted_deer' || kind === 'sambar') && variant === 0) {
      const antCol = kind === 'sambar' ? 0x4d3421 : 0x735238
      for (const side of [-1, 1]) {
        ellipsoid(headX - 0.1 * s, side * 0.24 * s, headZ + 0.44 * s, 0.05 * s, 0.06 * s, 0.38 * s, antCol, 6, 4, 0.28, headBob)
        ellipsoid(headX + 0.06 * s, side * 0.3 * s, headZ + 0.52 * s, 0.045 * s, 0.045 * s, 0.18 * s, antCol, 6, 4, -0.42, headBob)
      }
    }
    if (kind === 'blackbuck' && variant === 0) {
      for (const side of [-1, 1]) {
        ellipsoid(headX - 0.22 * s, side * 0.22 * s, headZ + 0.48 * s, 0.05 * s, 0.05 * s, 0.46 * s, 0x4e392a, 6, 4, 0.38, headBob)
      }
    }

    // Tail (with sway encoded as -(10 + amp))
    if (kind === 'lion' || kind === 'tiger' || kind === 'leopard' || kind === 'hyena') {
      for (let i = 0; i < 4; i++) {
        const tx = -bodyRx - i * 0.18 * s
        const tz = bodyZ + 0.06 * s + i * 0.07 * s
        const tailSway = -(10 + (0.04 + i * 0.03) * s)
        ellipsoid(tx, 0, tz, 0.13 * s, 0.07 * s, 0.07 * s, i === 3 ? BLACK : coat, 6, 4, 0, tailSway)
      }
    } else if (kind !== 'hippo') {
      ellipsoid(-bodyRx * 0.96, 0, bodyZ + 0.06 * s, 0.14 * s, 0.09 * s, 0.14 * s, slender ? WHITE : coat, 6, 4)
    }
  }

  function emitPrimate(kind: 'macaque' | 'nilgiri_langur' | 'common_langur', s: number) {
    const coat = kind === 'common_langur' ? 0xb4b2ab : 0x232025
    const ruff = kind === 'macaque' ? 0xdad8cf : kind === 'nilgiri_langur' ? 0xeed492 : 0x2e2a2c
    shadow(1.0 * s, 0.72 * s)
    // Perched / pacing primate with curved upright torso and long looping tail
    for (const side of [-1, 1]) {
      ellipsoid(0.32 * s, side * 0.26 * s, 0.45 * s, 0.12 * s, 0.12 * s, 0.46 * s, coat, 6, 4, 0, side * 0.45 * s)
      ellipsoid(-0.28 * s, side * 0.26 * s, 0.38 * s, 0.13 * s, 0.12 * s, 0.38 * s, coat, 6, 4, 0, -side * 0.45 * s)
    }
    swing = 0
    ellipsoid(0, 0, 0.78 * s, 0.54 * s, 0.34 * s, 0.38 * s, coat, 8, 5, -0.3)
    const headBob = 10 + 0.06 * s
    if (kind === 'macaque' || kind === 'nilgiri_langur') {
      ellipsoid(0.42 * s, 0, 1.18 * s, 0.32 * s, 0.36 * s, 0.34 * s, ruff, 6, 4, 0, headBob)
    }
    ellipsoid(0.52 * s, 0, 1.18 * s, 0.25 * s, 0.24 * s, 0.26 * s, kind === 'common_langur' ? ruff : 0x3b312e, 6, 4, 0, headBob)
    for (let i = 0; i < 5; i++) {
      const tx = -0.5 * s - i * 0.16 * s
      const tz = 0.85 * s + Math.sin(i * 0.7) * 0.32 * s
      ellipsoid(tx, 0, tz, 0.11 * s, 0.06 * s, 0.06 * s, i === 4 && kind === 'macaque' ? ruff : coat, 6, 4, 0, -(10 + i * 0.03 * s))
    }
  }

  function emitFlightlessBird(kind: 'ostrich' | 'emu', s: number, female = false) {
    const bodyCol = kind === 'ostrich' ? (female ? 0x8b7a69 : 0x222026) : 0x4f4038
    const neckCol = kind === 'ostrich' ? 0xeaa98e : 0x627383
    shadow(0.95 * s, 0.65 * s)
    for (const side of [-1, 1]) {
      const sw = side * 0.5 * s
      ellipsoid(0, side * 0.2 * s, 0.56 * s, 0.08 * s, 0.08 * s, 0.58 * s, 0x997455, 6, 4, 0, sw)
      ellipsoid(0.1 * s, side * 0.2 * s, 0.07 * s, 0.2 * s, 0.09 * s, 0.08 * s, BLACK, 6, 4, 0, sw)
    }
    swing = 0
    ellipsoid(-0.08 * s, 0, 1.15 * s, 0.68 * s, 0.44 * s, 0.48 * s, bodyCol, 8, 5)
    if (kind === 'ostrich') {
      for (const side of [-1, 1]) {
        ellipsoid(-0.18 * s, side * 0.38 * s, 1.18 * s, 0.44 * s, 0.16 * s, 0.28 * s, WHITE, 6, 4)
      }
      ellipsoid(-0.74 * s, 0, 1.24 * s, 0.24 * s, 0.2 * s, 0.22 * s, WHITE, 6, 4)
    }
    const neckBob = 10 + 0.08 * s
    const neckH = kind === 'ostrich' ? 0.65 * s : 0.45 * s
    ellipsoid(0.42 * s, 0, 1.48 * s + neckH * 0.35, 0.12 * s, 0.12 * s, neckH, neckCol, 6, 4, -0.18, neckBob)
    ellipsoid(0.56 * s, 0, 1.56 * s + neckH, 0.22 * s, 0.16 * s, 0.16 * s, neckCol, 6, 4, 0, neckBob)
    ellipsoid(0.8 * s, 0, 1.53 * s + neckH, 0.18 * s, 0.09 * s, 0.07 * s, 0xeb9828, 6, 4, 0, neckBob)
  }

  function emitWaterBird(kind: 'flamingo' | 'pelican' | 'swan_white' | 'swan_black', s: number) {
    if (kind === 'flamingo' || kind === 'pelican') {
      const col = kind === 'flamingo' ? 0xf37289 : 0xfbf8f0
      shadow(0.65 * s, 0.48 * s, 0x579eb8)
      for (const side of [-1, 1]) {
        ellipsoid(0, side * 0.14 * s, 0.48 * s, 0.055 * s, 0.055 * s, 0.48 * s, kind === 'flamingo' ? 0xf28d99 : 0xde9136, 6, 4, 0, side * 0.3 * s)
      }
      swing = 0
      ellipsoid(-0.08 * s, 0, 1.0 * s, 0.48 * s, 0.3 * s, 0.32 * s, col, 8, 5)
      const bob = 10 + 0.07 * s
      ellipsoid(0.32 * s, 0, 1.44 * s, 0.1 * s, 0.1 * s, 0.42 * s, col, 6, 4, -0.25, bob)
      ellipsoid(0.45 * s, 0, 1.78 * s, 0.16 * s, 0.12 * s, 0.12 * s, col, 6, 4, 0, bob)
      ellipsoid(0.68 * s, 0, 1.72 * s, 0.22 * s, 0.07 * s, 0.07 * s, kind === 'flamingo' ? BLACK : 0xf0932b, 6, 4, 0.2, bob)
    } else {
      // Swan gliding on Zoo Lake with V-wake ripple
      const col = kind === 'swan_white' ? 0xfefcf7 : 0x26252c
      const beak = kind === 'swan_white' ? 0xf17624 : 0xdc3b32
      shadow(0.9 * s, 0.56 * s, 0x8ccbe2)
      round(-0.4 * s, 0, 0.06, 0, 0.72 * s, 0, 0xd4f0fa, 8, 0.6, true)
      ellipsoid(-0.08 * s, 0, 0.36 * s, 0.68 * s, 0.38 * s, 0.3 * s, col, 8, 5)
      for (const side of [-1, 1]) {
        ellipsoid(-0.18 * s, side * 0.26 * s, 0.54 * s, 0.46 * s, 0.14 * s, 0.22 * s, col, 6, 4)
      }
      const bob = 10 + 0.05 * s
      ellipsoid(0.42 * s, 0, 0.74 * s, 0.11 * s, 0.1 * s, 0.4 * s, col, 6, 4, -0.22, bob)
      ellipsoid(0.54 * s, 0, 1.08 * s, 0.16 * s, 0.12 * s, 0.13 * s, col, 6, 4, 0, bob)
      ellipsoid(0.74 * s, 0, 1.04 * s, 0.14 * s, 0.06 * s, 0.06 * s, beak, 6, 4, 0, bob)
    }
  }

  function emitPeafowl(s: number) {
    shadow(1.1 * s, 0.9 * s)
    for (const side of [-1, 1]) {
      ellipsoid(0, side * 0.16 * s, 0.38 * s, 0.06 * s, 0.06 * s, 0.38 * s, 0x8d6e4e, 6, 4, 0, side * 0.35 * s)
    }
    swing = 0
    ellipsoid(0.08 * s, 0, 0.82 * s, 0.44 * s, 0.26 * s, 0.28 * s, 0x1b4ec9, 8, 5)
    const bob = 10 + 0.06 * s
    ellipsoid(0.42 * s, 0, 1.18 * s, 0.11 * s, 0.11 * s, 0.34 * s, 0x1b4ec9, 6, 4, -0.2, bob)
    ellipsoid(0.52 * s, 0, 1.48 * s, 0.15 * s, 0.12 * s, 0.13 * s, 0x1b4ec9, 6, 4, 0, bob)
    ellipsoid(0.48 * s, 0, 1.65 * s, 0.08 * s, 0.08 * s, 0.12 * s, 0x38bdf8, 6, 4, 0, bob)
    ellipsoid(0.69 * s, 0, 1.46 * s, 0.14 * s, 0.05 * s, 0.05 * s, 0xe8ad52, 6, 4, 0, bob)
    // Fanned iridescent tail train with gold & blue eyespots
    ellipsoid(-0.54 * s, 0, 1.24 * s, 0.14 * s, 1.05 * s, 0.82 * s, 0x209555, 8, 5, -0.35)
    for (let k = -2; k <= 2; k++) {
      const py = k * 0.34 * s
      const pz = 1.46 * s - Math.abs(k) * 0.12 * s
      ellipsoid(-0.66 * s, py, pz, 0.06 * s, 0.11 * s, 0.11 * s, 0xf2ca46, 6, 4)
      ellipsoid(-0.7 * s, py, pz, 0.04 * s, 0.06 * s, 0.06 * s, 0x1d4ed8, 6, 4)
    }
  }

  function emitCrocodile(s: number) {
    shadow(1.55 * s, 0.56 * s, 0x719264)
    swing = 0
    ellipsoid(0, 0, 0.24 * s, 1.05 * s, 0.38 * s, 0.24 * s, 0x456b38, 8, 5)
    ellipsoid(1.06 * s, 0, 0.22 * s, 0.65 * s, 0.24 * s, 0.15 * s, 0x567e46, 6, 4)
    for (const side of [-1, 1]) {
      ellipsoid(0.84 * s, side * 0.16 * s, 0.38 * s, 0.08 * s, 0.07 * s, 0.07 * s, BLACK, 6, 4)
      for (const lx of [-0.55 * s, 0.52 * s]) {
        ellipsoid(lx, side * 0.42 * s, 0.12 * s, 0.22 * s, 0.16 * s, 0.1 * s, 0x456b38, 6, 4)
      }
    }
    for (let k = 0; k < 5; k++) {
      ellipsoid((k - 2) * 0.26 * s, 0, 0.48 * s, 0.08 * s, 0.08 * s, 0.09 * s, 0x274120, 6, 4)
    }
    // Segmented swaying tail (mode = 3)
    for (let i = 0; i < 4; i++) {
      ellipsoid(-1.0 * s - i * 0.28 * s, 0, 0.19 * s, 0.28 * s, (0.24 - i * 0.04) * s, (0.16 - i * 0.02) * s, 0x456b38, 6, 4, 0, (0.06 + i * 0.08) * s)
    }
  }

  function emitOtter(s: number) {
    shadow(0.85 * s, 0.45 * s, 0x6ba7be)
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        ellipsoid(end * 0.42 * s, side * 0.24 * s, 0.16 * s, 0.14 * s, 0.12 * s, 0.14 * s, 0x5a3a28, 6, 4, 0, side * end * 0.3 * s)
      }
    }
    swing = 0
    ellipsoid(0, 0, 0.32 * s, 0.72 * s, 0.3 * s, 0.26 * s, 0x6e4934, 8, 5)
    ellipsoid(0.68 * s, 0, 0.4 * s, 0.26 * s, 0.22 * s, 0.22 * s, 0x6e4934, 6, 4, 0, 10 + 0.05 * s)
    ellipsoid(0.82 * s, 0, 0.34 * s, 0.16 * s, 0.18 * s, 0.14 * s, 0xe8d7be, 6, 4, 0, 10 + 0.05 * s)
    ellipsoid(-0.82 * s, 0, 0.24 * s, 0.42 * s, 0.13 * s, 0.11 * s, 0x5a3a28, 6, 4, 0, -(10 + 0.1 * s))
  }

  function emitButterfly(s: number, wingColor: number) {
    swing = 0
    ellipsoid(0, 0, 2.55, 0.42 * s, 0.12 * s, 0.12 * s, BLACK, 6, 4)
    for (const side of [-1, 1]) {
      const wSw = 0.85
      // Forewing + hindwing
      const r1 = (wingColor >> 16) / 255
      const g1 = ((wingColor >> 8) & 255) / 255
      const b1 = (wingColor & 255) / 255
      const r2 = (BLACK >> 16) / 255
      const g2 = ((BLACK >> 8) & 255) / 255
      const b2 = (BLACK & 255) / 255
      const z = 2.6
      const tipY = side * 0.98 * s
      const midY = side * 0.58 * s
      tri([0.28 * s, 0, z], [0.58 * s, tipY, z + 0.05], [-0.1 * s, midY, z + 0.02], wingColor, [0, 0, 1], 1, wSw)
      tri([0.28 * s, 0, z], [-0.1 * s, midY, z + 0.02], [-0.36 * s, side * 0.68 * s, z], wingColor, [0, 0, 1], 0.94, wSw)
      // Accent wing border triangle
      const a: Pt = [0.58 * s, tipY, z + 0.05]
      const b: Pt = [0.64 * s, tipY * 1.06, z + 0.05]
      const c: Pt = [0.16 * s, tipY * 0.92, z + 0.03]
      pushVert(a, r2, g2, b2, 0, 0, 1, wSw)
      pushVert(b, r2, g2, b2, 0, 0, 1, wSw)
      pushVert(c, r1 * 0.9, g1 * 0.9, b1 * 0.9, 0, 0, 1, wSw)
    }
  }

  // =========================================================================
  // 1. Static Zoo scenery (fences, pools, rocks, butterfly flowers, gate arch)
  // =========================================================================
  for (const ex of ZOO_EXHIBITS) {
    if (ex.fenceRadius) addFence(ex.lng, ex.lat, ex.fenceRadius[0], ex.fenceRadius[1])
    if (ex.pool) addPool(ex.lng, ex.lat, ex.pool[0], ex.pool[1], ex.pool[2])
  }
  for (const ex of ZOO_EXTRA_HABITATS) {
    if (ex.fenceRadius) addFence(ex.lng, ex.lat, ex.fenceRadius[0], ex.fenceRadius[1])
    if (ex.pool) addPool(ex.lng, ex.lat, ex.pool[0], ex.pool[1], ex.pool[2])
  }
  addFlowerShrubs(76.95577, 8.51092)
  addRockCluster(76.95432, 8.51015, -1.2, 0.8)
  addRockCluster(76.954, 8.51042, 1.5, -1.0)
  addRockCluster(76.95478, 8.51148, -2.5, -1.5)
  addRockCluster(76.95575, 8.51188, 2.5, 1.8)

  // Zoo entrance welcome arch.
  {
    const [gx, gy] = lngLatToZooMeters(ZOO_ENTRANCE.lng, ZOO_ENTRANCE.lat)
    // Local X follows the approach between the two adjacent lane nodes.
    setPose(gx, gy, Math.atan2(169, 100), 0, 0, 0, 0, 0)
    swing = 0
    box(0, -3.6, 0, 1.3, 1.3, 4.6, 0x8b4630)
    box(0, 3.6, 0, 1.3, 1.3, 4.6, 0x8b4630)
    box(0, 0, 4.4, 1.7, 9.2, 1.05, 0xc95a36)
    box(0, 0, 5.45, 1.2, 7.6, 0.55, 0xf2c97d)
  }

  // =========================================================================
  // 2. New 3D Animated Animals across all 16 core habitats + 6 extra habitats
  // =========================================================================
  function placeAnimal(
    lng: number,
    lat: number,
    rx: number,
    ry: number,
    spd: number,
    ph: number,
    drawFn: () => void,
    modeOverride = 2,
    yaw = 0,
  ) {
    const [mx, my] = lngLatToZooMeters(lng, lat)
    setPose(mx, my, yaw, spd, ph, rx, ry, modeOverride)
    drawFn()
  }

  // 0: Lion-tailed macaque (pair)
  placeAnimal(76.95432, 8.51015, 2.8, 1.8, 0.42, 0.3, () => emitPrimate('macaque', 2.35))
  placeAnimal(76.95434, 8.51016, 1.9, 1.2, 0.38, 3.2, () => emitPrimate('macaque', 2.0))

  // 1: Nilgiri langur (pair)
  placeAnimal(76.954, 8.51042, 4.6, 3.2, 0.4, 1.1, () => emitPrimate('nilgiri_langur', 2.4))
  placeAnimal(76.95403, 8.51043, 3.0, 2.0, 0.44, 4.1, () => emitPrimate('nilgiri_langur', 2.05))

  // 2: Aquatic aviary (2 Flamingos + 2 Pelicans)
  placeAnimal(76.95408, 8.51082, 5.2, 3.3, 0.32, 0.5, () => emitWaterBird('flamingo', 2.55))
  placeAnimal(76.9541, 8.51083, 4.0, 2.4, 0.35, 2.6, () => emitWaterBird('flamingo', 2.35))
  placeAnimal(76.95406, 8.51081, 3.4, 2.0, 0.28, 4.7, () => emitWaterBird('pelican', 2.45))
  placeAnimal(76.95409, 8.5108, 4.5, 2.8, 0.3, 1.4, () => emitWaterBird('pelican', 2.25))

  // 3: Sloth bear
  placeAnimal(76.95472, 8.51122, 4.2, 4.2, 0.34, 2.0, () => emitQuadruped('sloth_bear', 3.05, 0, 0x2c272b, 0x2c272b))

  // 4: Lion + Lioness
  placeAnimal(76.95478, 8.51148, 6.8, 4.6, 0.34, 0.9, () => emitQuadruped('lion', 3.2, 0, 0xd8983d, 0xf2d18e))
  placeAnimal(76.9548, 8.51149, 4.6, 3.2, 0.36, 3.9, () => emitQuadruped('lion', 2.75, 1, 0xe0aa54, 0xf6ddb0))

  // 5: Emu (pair)
  placeAnimal(76.95472, 8.51215, 4.4, 5.0, 0.38, 1.7, () => emitFlightlessBird('emu', 2.7))
  placeAnimal(76.95474, 8.51216, 2.9, 3.6, 0.42, 4.8, () => emitFlightlessBird('emu', 2.4))

  // 6: Greater One-Horned Rhino
  placeAnimal(76.95402, 8.51338, 6.8, 3.9, 0.24, 0.4, () => emitQuadruped('rhino', 3.6, 0, 0x767c83, 0x666b72))

  // 7: Hippos (one wading in pool, one roaming bank)
  placeAnimal(76.9547, 8.51302, 3.0, 2.0, 0.22, 1.2, () => emitQuadruped('hippo', 3.4, 0, 0x826570, 0x775b66))
  placeAnimal(76.95476, 8.51303, 5.1, 3.2, 0.26, 4.3, () => emitQuadruped('hippo', 3.05, 1, 0x8b6e78, 0x7a606a))

  // 8: Spotted deer (stag + doe + fawn)
  placeAnimal(76.95535, 8.5131, 7.6, 5.0, 0.4, 0.6, () => emitQuadruped('spotted_deer', 2.9, 0, 0xd17c38, WHITE))
  placeAnimal(76.95536, 8.51311, 5.4, 3.6, 0.43, 2.8, () => emitQuadruped('spotted_deer', 2.5, 1, 0xd88844, WHITE))
  placeAnimal(76.95534, 8.51309, 4.0, 2.6, 0.46, 5.0, () => emitQuadruped('spotted_deer', 1.85, 2, 0xe09652, WHITE))

  // 9: Gaur (pair of Indian bison)
  placeAnimal(76.95522, 8.51272, 5.6, 4.6, 0.26, 1.5, () => emitQuadruped('gaur', 3.5, 0, 0x3b261f, 0x32201a))
  placeAnimal(76.95524, 8.51271, 3.6, 3.0, 0.28, 4.6, () => emitQuadruped('gaur', 3.05, 1, 0x4b332a, 0x3d2922))

  // 10: Blackbuck (male + female)
  placeAnimal(76.95588, 8.51262, 8.0, 6.0, 0.44, 0.8, () => emitQuadruped('blackbuck', 2.8, 0, 0x282124, WHITE))
  placeAnimal(76.9559, 8.51261, 5.8, 4.2, 0.46, 3.8, () => emitQuadruped('blackbuck', 2.45, 1, 0xd99b4c, WHITE))

  // 11: Indian Leopard
  placeAnimal(76.95531, 8.51178, 4.6, 3.6, 0.4, 2.3, () => emitQuadruped('leopard', 2.9, 0, 0xe8ad42, 0xf7e7c4))

  // 12: Bengal Tiger
  placeAnimal(76.95575, 8.51188, 7.0, 5.0, 0.35, 1.1, () => emitQuadruped('tiger', 3.3, 0, 0xee7822, WHITE))

  // 13: Crocodiles (2 basking + swaying tails)
  placeAnimal(76.9554, 8.51155, 0, 0, 0, 0.7, () => emitCrocodile(3.15), 3, 0.55)
  placeAnimal(76.95545, 8.51154, 0, 0, 0, 3.4, () => emitCrocodile(2.65), 3, -2.3)

  // 14: Butterfly park (5 vibrant butterflies)
  const butterflyColors = [0xff8c1a, 0x38bdf8, 0xfacc15, 0xf472b6, 0xff6b35]
  butterflyColors.forEach((col, i) => {
    placeAnimal(76.95577, 8.51092, 2.8 + (i % 3) * 0.7, 2.4 + ((i + 1) % 2) * 0.8, 0.75 + i * 0.08, i * 1.3, () =>
      emitButterfly(2.6, col), 4)
  })

  // 15: Ostrich (male + female)
  placeAnimal(76.95567, 8.51065, 3.4, 2.6, 0.4, 0.9, () => emitFlightlessBird('ostrich', 2.95, false))
  placeAnimal(76.95569, 8.51066, 2.2, 1.8, 0.42, 4.0, () => emitFlightlessBird('ostrich', 2.65, true))

  // Extra 1: Zoo Lake Swans (3 White Swans + 2 Black Swans gliding across the real water lake!)
  placeAnimal(76.95405, 8.51238, 7.5, 14.0, 0.19, 0.2, () => emitWaterBird('swan_white', 3.1))
  placeAnimal(76.95408, 8.51225, 6.0, 11.0, 0.21, 2.1, () => emitWaterBird('swan_white', 2.9))
  placeAnimal(76.95403, 8.51212, 4.8, 8.0, 0.22, 4.0, () => emitWaterBird('swan_white', 2.75))
  placeAnimal(76.9541, 8.51245, 5.2, 9.5, 0.2, 1.2, () => emitWaterBird('swan_black', 2.95))
  placeAnimal(76.95402, 8.51228, 4.5, 7.5, 0.23, 5.1, () => emitWaterBird('swan_black', 2.7))

  // Extra 2: Sambar Deer (stag + doe)
  placeAnimal(76.95516, 8.51351, 4.2, 2.5, 0.36, 0.8, () => emitQuadruped('sambar', 3.1, 0, 0x6d4a31, 0x9b7a5e))
  placeAnimal(76.95518, 8.5135, 2.8, 1.6, 0.38, 3.9, () => emitQuadruped('sambar', 2.7, 1, 0x7b563c, 0xa8866a))

  // Extra 3: Asian Otters (2 playful otters)
  placeAnimal(76.95428, 8.51116, 3.4, 2.4, 0.52, 0.5, () => emitOtter(2.45))
  placeAnimal(76.9543, 8.51117, 2.2, 1.6, 0.55, 3.6, () => emitOtter(2.15))

  // Extra 4: Indian Peafowl (2 peacocks with fanned iridescent tail trains)
  placeAnimal(76.95598, 8.51084, 2.7, 2.0, 0.3, 1.0, () => emitPeafowl(2.85))
  placeAnimal(76.95599, 8.51085, 1.7, 1.3, 0.34, 4.2, () => emitPeafowl(2.55))

  // Extra 5: Striped Hyena
  placeAnimal(76.95615, 8.51172, 4.3, 3.3, 0.39, 1.8, () => emitQuadruped('hyena', 2.8, 0, 0xb8a68e, 0xd8cab5))

  // Extra 6: Common Langur (pair)
  placeAnimal(76.95365, 8.50966, 4.2, 2.8, 0.4, 0.9, () => emitPrimate('common_langur', 2.35))
  placeAnimal(76.95367, 8.50967, 2.8, 1.8, 0.43, 3.8, () => emitPrimate('common_langur', 2.05))

  const baseEnd = vertices.length / ZOO_STRIDE

  // =========================================================================
  // 3. Zoo Crowd using the EXISTING Human Models from humanModel.ts
  // =========================================================================
  const humanBuilder: HumanBuilder = {
    setSwing(value: number) {
      swing = value
    },
    box(x, y, z, w, d, h, color) {
      box(x, y, z, w, d, h, color, true, 0.3)
    },
    round(x, y, z, r, top, h, color, n, ratio) {
      round(x, y, z, r, top, h, color, n, ratio, true, 0.3)
    },
  }

  // 3a. Strolling crowd along real OSM Zoo footpaths
  const strollerEnds: number[] = []
  ZOO_STROLL_SEGMENTS.forEach(([lng, lat, segAngle, walkDist], idx) => {
    const [sx, sy] = lngLatToZooMeters(lng, lat)
    const k = 3.25 * (idx % 4 === 0 ? 0.83 : 1)
    setPose(sx, sy, segAngle, 0.49, idx * 2.1 + 0.7, walkDist, 1, 1)
    emitHuman(humanBuilder, 0, 0, idx, k, 0xb2aa97, -0.3)
    strollerEnds.push(vertices.length / ZOO_STRIDE)
  })

  // 3b. Exhibit viewing crowd gathered on nearest footpath facing each enclosure
  const exhibitRanges: Array<{ start: number; perVisitor: number[] }> = []
  ZOO_EXHIBITS.forEach((ex, exIdx) => {
    const start = vertices.length / ZOO_STRIDE
    const perVisitor: number[] = []
    const [vx, vy] = lngLatToZooMeters(ex.viewerLng, ex.viewerLat)
    const tx = Math.cos(ex.pathTan)
    const ty = Math.sin(ex.pathTan)
    for (let j = 0; j < MAX_VIEWERS_PER_EXHIBIT; j++) {
      const spread = (j - (MAX_VIEWERS_PER_EXHIBIT - 1) / 2) * 1.65
      const px = vx + tx * spread
      const py = vy + ty * spread
      const yaw = ex.faceAngle + ((j % 3) - 1) * 0.24
      const idx = exIdx * 7 + j + 3
      const k = 3.25 * (idx % 4 === 0 ? 0.83 : 1)
      setPose(px, py, yaw, 0.49, idx * 1.9 + 0.5, 0.42, 0, 1)
      emitHuman(humanBuilder, 0, 0, idx, k, 0xb2aa97, -0.3)
      perVisitor.push(vertices.length / ZOO_STRIDE)
    }
    exhibitRanges.push({ start, perVisitor })
  })

  return {
    vertices: new Float32Array(vertices),
    baseEnd,
    strollerEnds,
    exhibitRanges,
  }
}

/** Finds a Zoo animal exhibit near a clicked map coordinate, returning its name, audioId, and index. */
export function findZooExhibitNear(lng: number, lat: number, maxMeters = 22) {
  let best:
    | { index: number; audioId: ZooAudioId; name: string; lng: number; lat: number; distance: number }
    | undefined
  for (const ex of ZOO_EXHIBITS) {
    const d = Math.hypot((lng - ex.lng) * 110100, (lat - ex.lat) * 110600)
    if (d <= maxMeters && (!best || d < best.distance)) {
      best = { index: ex.index, audioId: ex.audioId, name: ex.name, lng: ex.lng, lat: ex.lat, distance: d }
    }
  }
  for (const ex of ZOO_EXTRA_HABITATS) {
    const d = Math.hypot((lng - ex.lng) * 110100, (lat - ex.lat) * 110600)
    if (d <= maxMeters && (!best || d < best.distance)) {
      best = { index: -1, audioId: ex.audioId, name: ex.name, lng: ex.lng, lat: ex.lat, distance: d }
    }
  }
  return best
}

/** Returns map coordinates for a Zoo animal stop by audioId. */
export function zooHabitatCoords(audioId: ZooAudioId): { lng: number; lat: number } | undefined {
  return (
    ZOO_EXHIBITS.find((e) => e.audioId === audioId) ?? ZOO_EXTRA_HABITATS.find((e) => e.audioId === audioId)
  )
}

const ANIMAL_COLORS: Record<AnimalSpecies, string> = {
  macaque: '#2f292f',
  nilgiri_langur: '#2b272c',
  aviary: '#f37289',
  sloth_bear: '#2c272b',
  lion: '#d8983d',
  emu: '#5b4b42',
  rhino: '#6e747c',
  hippo: '#826570',
  spotted_deer: '#d17c38',
  gaur: '#4b332a',
  blackbuck: '#282124',
  leopard: '#e8ad42',
  tiger: '#ee7822',
  crocodile: '#456b38',
  butterfly: '#ff8c1a',
  ostrich: '#222026',
  swan: '#fdfaf2',
  sambar: '#6d4a31',
  otter: '#6e4934',
  peafowl: '#1b4ec9',
  hyena: '#9c8971',
  common_langur: '#8e8c85',
}

/** Returns 2D fallback coordinates for zoo animals and human crowd figures. */
export function zooFallbackOverlay(zooPercent: number) {
  const animals = [
    ...ZOO_EXHIBITS.map((ex) => ({
      key: 'ex-' + ex.index,
      audioId: ex.audioId,
      name: ex.name,
      lng: ex.lng,
      lat: ex.lat,
      color: ANIMAL_COLORS[ex.species],
    })),
    ...ZOO_EXTRA_HABITATS.map((ex, i) => ({
      key: 'extra-' + i,
      audioId: ex.audioId,
      name: ex.name,
      lng: ex.lng,
      lat: ex.lat,
      color: ANIMAL_COLORS[ex.species],
    })),
  ]
  const count = Math.max(8, Math.min(MAX_ZOO_STROLLERS, Math.round((zooPercent / 100) * MAX_ZOO_STROLLERS)))
  const crowd = ZOO_STROLL_SEGMENTS.slice(0, count).map(([lng, lat], i) => ({
    key: 'zc-' + i,
    lng,
    lat,
    color: ['#b94335', '#117464', '#374e8d', '#8b3860'][i % 4],
  }))
  return { animals, crowd }
}
