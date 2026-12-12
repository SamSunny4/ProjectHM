import type { StopId, Level } from '../contracts'
import { crowdCountForLevel } from './data'

// Local metres, x along the facade, y towards its forecourt, z up.
// Rounded roof envelopes follow the mapped footprints. See scripts/README.md.
export const sites = {
  napier: { lng: 76.95515, lat: 8.50893, angle: -37, span: 88, depth: 56, forecourt: 17 },
  gallery: { lng: 76.95518, lat: 8.51104, angle: -24, span: 56, depth: 61, forecourt: 22 },
  palace: { lng: 76.9581, lat: 8.51068, angle: 1, span: 74, depth: 70, forecourt: 28 },
}
export function isSite(id: string): id is StopId {
  return Object.hasOwn(sites, id)
}
type Point = [number, number, number]
export const stride = 9
const wood = 0x67382c,
  brick = 0xb95437,
  cream = 0xffe2aa,
  tile = 0xc45530,
  jade = 0x245051,
  gold = 0xffc352
const tau = Math.PI * 2

// Fixed low-discrepancy positions keep visitors in place as the count varies.
export function lawnPoint(id: StopId, i: number) {
  const { span, depth } = sites[id]
  const u = ((i + 1) * 0.754877666) % 1,
    v = ((i + 1) * 0.569840296) % 1
  return i % 2 === 0
    ? [(i % 4 === 0 ? -1 : 1) * (span / 2 + 7 + u * 28), (v - 0.5) * depth]
    : [(u - 0.5) * (span + 24), (i % 4 === 1 ? 1 : -1) * (depth / 2 + 6 + v * 33)]
}
export function miniature(id: StopId, level: Level, overview = false, ends?: number[]) {
  const { span, depth, forecourt } = sites[id]
  const vertices: number[] = []
  // Each vertex stores position, baked colour, walking phase, limb swing and stride.
  let phase = 0,
    swing = 0,
    walk = 0
  function face(points: Point[], color: number, light = 1) {
    const r = ((color >> 16) * light) / 255,
      g = (((color >> 8) & 255) * light) / 255,
      b = ((color & 255) * light) / 255
    for (let i = 2; i < points.length; i++) {
      for (const p of [points[0], points[i - 1], points[i]]) {
        const joint = swing && Math.min(1, Math.max(0, 1 - (p[2] - 0.33) / Math.abs(swing)))
        vertices.push(...p, r, g, b, phase, swing * joint, walk)
      }
    }
  }
  function box(x: number, y: number, z: number, w: number, d: number, h: number, color: number) {
    const X = x + w / 2,
      Y = y + d / 2,
      a = x - w / 2,
      b = y - d / 2,
      t = z + h
    face(
      [
        [a, b, t],
        [X, b, t],
        [X, Y, t],
        [a, Y, t],
      ],
      color,
      1.09,
    )
    if (!h) return
    face(
      [
        [a, Y, z],
        [X, Y, z],
        [X, Y, t],
        [a, Y, t],
      ],
      color,
      0.96,
    )
    face(
      [
        [a, b, z],
        [X, b, z],
        [X, b, t],
        [a, b, t],
      ],
      color,
      0.72,
    )
    face(
      [
        [X, b, z],
        [X, Y, z],
        [X, Y, t],
        [X, b, t],
      ],
      color,
      0.76,
    )
    face(
      [
        [a, b, z],
        [a, Y, z],
        [a, Y, t],
        [a, b, t],
      ],
      color,
      1.02,
    )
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
  ) {
    const point = (a: number, s: number, height: number): Point => [
      x + s * Math.cos(a),
      y + s * Math.sin(a) * ratio,
      height,
    ]
    const cap: Point[] = []
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        b = (tau * (i + 1)) / n
      const c = point(a, top, z + h)
      cap.push(c)
      if (h)
        face(
          [point(a, r, z), point(b, r, z), point(b, top, z + h), c],
          color,
          0.87 + 0.18 * Math.sin(a - 0.8),
        )
    }
    if (top) face(cap, color, 1.05)
  }
  function roof(x: number, y: number, z: number, w: number, d: number, h: number, color = tile) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - d / 2,
      e = y + d / 2
    const ridge = Math.max(0, (w - d * 0.86) / 2),
      ry = Math.max(0, (d - w) / 2)
    const p: Point = [x - ridge, y - ry, z + h],
      q: Point = [x + ridge, y + ry, z + h]
    box(x, y, z - 0.36, w, d, 0.36, wood)
    face([[a, e, z], [b, e, z], q, ry ? q : p], color, 1.06)
    face([[a, c, z], [b, c, z], ry ? p : q, p], color, 0.79)
    face([[a, c, z], [a, e, z], ry ? q : p, p], color, 1.23)
    face([[b, c, z], [b, e, z], q, ry ? p : q], color, 0.72)
    box(x, y, z + h - 0.08, ridge * 2 + 0.48, ry * 2 + 0.48, 0.31, 0xffaa64)
    // Tiled eave courses along the front slope.
    if (!ry)
      for (let i = 1; i < 9; i++) {
        const t = i / 10
        box(x, e - (d * t) / 2, z + h * t, w * (1 - t) + 2 * ridge * t, 0.09, 0.085, 0x9c4229)
      }
  }
  function windowArch(x: number, y: number, z: number, w: number, h: number, side: number) {
    function pane(width: number, height: number, offset: number, color: number) {
      const j = y + side * offset
      const pts: Point[] = [
        [x - width / 2, j, z],
        [x + width / 2, j, z],
      ]
      for (let k = 0; k <= 8; k++)
        pts.push([
          x + width * 0.5 * Math.cos((k * Math.PI) / 8),
          j,
          z + height - width * 0.5 + width * 0.5 * Math.sin((k * Math.PI) / 8),
        ])
      face(pts, color)
    }
    pane(w + 0.52, h + 0.36, 0.06, cream)
    pane(w, h, 0.13, wood)
    pane(w * 0.73, h - 0.28, 0.2, jade)
    box(x, y + side * 0.26, z - 0.18, w + 0.84, 0.46, 0.3, cream)
    if (!overview) {
      box(x, y + side * 0.26, z, w * 0.07, 0.11, h - 0.32, 0xe2ad6b)
      box(x, y + side * 0.27, z + h * 0.57, w, 0.12, 0.13, 0xe2ad6b)
    }
  }
  function hall(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    bays: number,
    color = brick,
  ) {
    if (z === 1.45) box(x + 1.25, y - 0.67, 1.445, w + 2.8, d + 1.64, 0, 0xbe966e)
    box(x, y, z, w, d, h, color)
    box(x, y, z, w + 0.6, d + 0.6, 0.56, cream)
    box(x, y, z + h - 0.93, w + 0.38, d + 0.38, 0.35, cream)
    box(x, y, z + h - 0.53, w + 0.6, d + 0.6, 0.53, wood)
    for (const side of [-1, 1]) {
      for (let i = 0; i < bays; i++)
        windowArch(
          x + w * ((i + 0.5) / bays - 0.5),
          y + (side * d) / 2,
          z + 0.79,
          Math.min(2.1, (w / bays) * 0.48),
          h - 2.3,
          side,
        )
      for (let j = 0; j <= bays; j++)
        box(x + w * (j / bays - 0.5), y + (side * d) / 2, z, 0.34, 0.36, h - 0.56, cream)
      const n = Math.max(2, Math.round(d / 4))
      for (let i = 0; i < n; i++) {
        const sy = y + d * ((i + 0.5) / n - 0.5)
        box(x + (side * w) / 2, sy, z + 1, 0.25, 1.95, h - 2.5, cream)
        box(x + side * (w / 2 + 0.12), sy, z + 1.15, 0.18, 1.46, h - 3.05, jade)
      }
    }
  }
  function stairs(x: number, y: number, w: number) {
    for (let i = 0; i < 5; i++) box(x, y + i * 0.51, 0.2, w - i * 0.07, 0.57, (5 - i) * 0.21, 0xd5b69b)
  }
  function gable(x: number, y: number, z: number, w: number, h: number) {
    for (const [t, o, color] of [
      [1, 0, wood],
      [0.82, 0.12, cream],
      [0.68, 0.23, brick],
      [0.42, 0.34, jade],
    ]) {
      face(
        [
          [x - (w * t) / 2, y + o, z],
          [x + (w * t) / 2, y + o, z],
          [x, y + o, z + h * t],
        ],
        color,
      )
    }
    round(x, y, z + h, 0.2, 0.09, 1.3, gold, 6)
  }
  // Sculpted lawn and the paved approach. No baked aerial imagery.
  if (!overview) {
    box(0, 0, -2.2, span - 0.6, depth - 0.6, 1.45, 0x956743)
    box(0, 0, -0.78, span, depth, 0.58, 0xf5d093)
    box(0, 0, -0.2, span, depth, 0.32, 0x95bb64)
    box(0, 0, 0.13, span - 2, depth - 2, 0, 0xa5ce79)
  }
  const width = span - 19
  box(0, forecourt, 0.23, width + 4, 5.7, 0, 0xe8cfab)
  box(0, (depth / 2 + forecourt) / 2, 0.24, 6.7, depth / 2 - forecourt, 0, 0xf5dbb8)
  box(0, 0, 0.25, width, forecourt * 2 - 4, 1, 0xa47d63)
  box(0, 0, 1.22, width + 0.4, forecourt * 2 - 3.8, 0.22, 0xf2cc97)
  if (id === 'napier') {
    for (const s of [-1, 1]) {
      const x = s * 20
      hall(x, 0, 1.45, 21.5, 19, 7.6, 5, 0xd87247)
      roof(x, 0, 9.1, 24.5, 22, 5.9, 0xb54a29)
      hall(x, 0, 12.9, 12, 9, 4.5, 4, wood)
      roof(x, 0, 17.4, 14.8, 11.5, 3.8)
      gable(x, 11.15, 9.1, 9, 3.9)
      // Twin square towers flank the high central entrance.
      const tx = s * 8.6
      hall(tx, 8.8, 1.45, 4.8, 5, 11.2, 1)
      hall(tx, 8.8, 12.65, 4.8, 5, 7.3, 1)
      roof(tx, 8.8, 20, 6.4, 6.4, 3.7, 0x9c4128)
      round(tx, 8.8, 23.5, 0.36, 0.06, 1.8, gold)
    }
    hall(0, 0, 1.45, 16, 22, 8.6, 5)
    hall(0, 0, 10.05, 16, 22, 6.9, 5, 0xc5603c)
    roof(0, 0, 17.1, 19, 24, 6.1, 0xae4229)
    hall(0, 0, 21.1, 7, 7, 4.6, 3, wood)
    roof(0, 0, 25.7, 8.8, 8.8, 4)
    round(0, 0, 29.6, 0.32, 0.05, 2.7, gold, 8)
    hall(0, 11.3, 1.45, 12, 4.6, 8, 5, wood)
    roof(0, 11.3, 9.55, 14, 6.1, 3.7)
    gable(0, 14.45, 9.55, 14, 5.4)
    stairs(0, 14.5, 7.4)
  } else if (id === 'gallery') {
    // Two skewed wings to the rear and a separate southern pavilion.
    for (const s of [-1, 1]) {
      hall(s * 6, -12, 1.45, 7.6, 16, 5.5, 2, 0xf3c588)
      roof(s * 6, -12, 7, 9.5, 17.8, 4.2)
    }
    hall(0, -2, 1.45, 20, 9.5, 6, 6, 0xffd397)
    roof(0, -2, 7.48, 23, 12, 5.2)
    // A small planted courtyard beside the gallery.
    box(-11, 11, 1.46, 9.2, 13, 0.42, 0xbf9167)
    box(-11, 11, 1.88, 8.7, 12.5, 0.14, 0x87ae57)
    for (let i = 0; i < 3; i++) {
      round(-11, 7 + i * 4, 2, 1.68, 1.28, 1.75, 0x508046)
      round(-11, 7 + i * 4, 3.75, 1.28, 0.58, 0.92, 0x87ac44)
    }
    hall(3, 11, 1.45, 16, 14, 6.5, 5, 0xf5cc93)
    roof(3, 11, 8, 18.8, 16, 5.4, 0xa84126)
    for (let i = 0; i < 4; i++) box(-1 + i * 2.65, 19, 1.45, 0.44, 0.46, 4.6, wood)
    roof(3, 18.5, 6.1, 10.5, 4.2, 2.3)
    gable(3, 20.65, 6.1, 8.5, 3.6)
    stairs(3, 20, 7)
  } else {
    hall(0, 0, 1.45, 45.5, 28, 6.5, 11, 0xb94432)
    hall(0, 0, 7.95, 45.5, 28, 5.7, 11, 0xd05a41)
    roof(0, 0, 13.75, 49, 31.5, 7, 0x9e3d26)
    hall(13, -14, 1.45, 18, 15, 10, 5)
    roof(13, -14, 11.5, 20, 17, 5)
    for (const x of [-13.8, 13.8]) {
      round(x + 1, 13, 1.446, 0, 10.1, 0, 0xc69a70, 24)
      round(x, 14, 1.45, 9.2, 9.2, 11.7, 0xc65439, 24)
      for (const z of [1.5, 7, 12.4]) round(x, 14, z, 9.6, 9.6, 0.56, cream, 24)
      for (let i = 0; i <= 10; i++) {
        const a = (i * Math.PI) / 10,
          px = x + 9.2 * Math.cos(a),
          py = 14 + 9.2 * Math.sin(a)
        round(px, py, 1.5, 0.28, 0.28, 11.2, cream, 6)
        for (const z of [2.2, 8])
          round(x + 9 * Math.cos(a + 0.15), 14 + 9 * Math.sin(a + 0.15), z, 1, 1, 3.6, jade, 8)
      }
      round(x, 14, 13.2, 10.5, 0.36, 6.3, 0x983b25, 24)
      round(x, 14, 19.4, 0.39, 0.08, 2, gold, 8)
    }
    hall(0, 16, 1.45, 11, 9, 7.2, 3)
    roof(0, 16, 8.7, 13, 11, 3.5)
    gable(0, 21.7, 8.7, 11, 3.8)
    stairs(0, 25.2, 10)
  }
  function palm(x: number, y: number, h: number) {
    round(x + 1, y, 0.28, 0, 3.1, 0, 0x729355, 10, 0.58)
    round(x, y, 0.3, 0.5, 0.24, h, 0x835632, 7)
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11,
        dx = Math.cos(a),
        dy = Math.sin(a),
        r = 3.4 + (i % 3) * 0.8
      const tip: Point = [x + dx * r, y + dy * r, h - 1.1 + (i % 2) * 2]
      const mid: Point = [x + dx * r * 0.5, y + dy * r * 0.5, h + 1.8 + (i % 2)]
      for (const s of [-1, 1]) {
        const edge: Point = [mid[0] + dy * s * 0.85, mid[1] - dx * s * 0.85, mid[2] - 0.72]
        face([[x, y, h], mid, edge], s === 1 ? 0x489249 : 0x31744b)
        face([edge, mid, tip], s === 1 ? 0x87b83d : 0x529541)
      }
    }
  }
  function shrub(x: number, y: number, r: number, i: number) {
    const green = [0x629f4a, 0x368357, 0x91b63b, 0x317658][i % 4]
    round(x + 0.4, y, 0.26, 0, r * 1.18, 0, 0x759756, 9, 0.77)
    round(x, y, 0.3, r * 0.64, r, r * 0.84, green, 8)
    round(x, y, 0.3 + r * 0.84, r, r * 0.53, r * 0.82, green + 0x122306, 8)
    if (i % 4 === 0) round(x + 0.25, y + 0.22, 0.3 + r * 1.65, 0.4, 0.23, 0.32, 0xff9263, 6)
  }
  for (const s of [-1, 1]) {
    const edge = s * (span / 2 - 4.4)
    palm(edge, forecourt - 2, 13 + (s + 1) * 1.6)
    palm(edge - s * 2, -forecourt + 2, 17)
    for (let i = 0; i < 6; i++)
      shrub(edge + (i % 2) * 1.7, -forecourt + 6 + (i * (forecourt * 2 - 10)) / 6, 2.1 + (i % 3) * 0.61, i)
    for (let i = 0; i < 9; i++)
      shrub(s * (6 + (i * (width / 2 - 4)) / 9), forecourt + 5, 0.84 + (i % 2) * 0.34, i)
    for (let i = 0; i < 5; i++)
      shrub(s * (7 + (i * (width / 2 - 5)) / 5), -depth / 2 + 4, 2.7 + (i % 3), i + 1)
  }
  // Scattered canopy groups along the park edges. Positions are illustrative.
  if (overview) {
    const groves = {
      napier: [
        [-57, -19],
        [-51, 35],
        [53, -18],
        [63, 36],
        [-72, -4],
        [2, -50],
      ],
      gallery: [
        [-46, -28],
        [-64, 6],
        [-45, 44],
        [36, 42],
        [26, 66],
        [57, -12],
        [15, 101],
        [-22, 111],
        [43, 113],
      ],
      palace: [
        [-56, -27],
        [-67, 15],
        [61, 9],
        [67, -42],
        [11, 61],
        [-44, 80],
        [38, 83],
      ],
    }
    for (const [x, y] of groves[id]) {
      for (let i = 0; i < 4; i++) {
        const px = x + Math.cos(i * 2.4 + x) * i * 3.9,
          py = y + Math.sin(i * 2.4 + x) * i * 3.9
        const r = 3 + ((i * 7 + Math.abs(x)) % 4)
        round(px + 1.8, py - 1, 0.18, 0, r * 1.14, 0, 0x80a878, 9, 0.81)
        round(px, py, 0, 0.5, 0.39, 5, wood, 6)
        const green = [0x498862, 0x6ca15a, 0x82ad54, 0x528e56][i]
        round(px, py, 3, r * 0.6, r, 3, green, 8)
        round(px, py, 6, r, r * 0.59, r * 0.74, green + 0x091807, 8)
      }
    }
  }
  // Individual characters with paired arms and legs. Enlarge them on the
  // street map so their silhouettes remain visible between the pins.
  const count = ends ? (id === 'palace' ? 100 : 22) : crowdCountForLevel(level)
  const palette = [0xf5a331, 0x158e8a, 0xcc3e42, 0x4576a5, 0xf2dc69, 0x934e79]
  for (let i = 0; i < count; i++) {
    ends?.push(vertices.length / stride)
    const [x, y] = ends
      ? lawnPoint(id, i)
      : [((((i * 5) % count) + 0.5) / count - 0.5) * (width - 2), forecourt + ((i % 3) - 1) * 1.56 + 0.75]
    const k = (overview ? 3.25 : 1.96) * (i % 4 === 0 ? 0.83 : 1)
    const skin = [0xbe7846, 0xffbb83, 0x945133][i % 3]
    phase = i * 2.7 + 1
    walk = ends ? 2.7 : Math.min(1.9, (width / count) * 0.28)
    round(x + 0.11 * k, y, 0.31, 0, 0.47 * k, 0, 0xba9774, 8, 0.56)
    for (const s of [-1, 1]) {
      swing = s * k
      box(x, y + s * 0.112 * k, 0.33, 0.18 * k, 0.165 * k, 0.8 * k, 0x263b50)
      box(x + 0.04 * k, y + s * 0.112 * k, 0.33, 0.27 * k, 0.18 * k, 0.12 * k, 0x343136)
      swing = -s * k * 1.29
      round(x, y + s * 0.253 * k, 0.33 + 0.72 * k, 0.068 * k, 0.087 * k, 0.56 * k, skin, 6)
    }
    swing = 0
    round(x, y, 0.33 + 0.7 * k, 0.215 * k, 0.274 * k, 0.66 * k, palette[i % 6], 8)
    if (i % 3 === 2) round(x, y, 0.33 + 0.34 * k, 0.33 * k, 0.218 * k, 0.56 * k, 0xa83f49, 8)
    if (i % 3 === 1) box(x - 0.24 * k, y, 0.33 + 0.82 * k, 0.18 * k, 0.38 * k, 0.42 * k, 0xbc6d29)
    round(x, y, 0.33 + 1.35 * k, 0.164 * k, 0.233 * k, 0.32 * k, skin, 8)
    round(x, y, 0.33 + 1.6 * k, 0.253 * k, 0.16 * k, 0.215 * k, 0x362927, 8)
    if (i % 4 === 0) round(x, y, 0.33 + 1.77 * k, 0.337 * k, 0.155 * k, 0.12 * k, 0xf5d3a3, 8)
  }
  ends?.push(vertices.length / stride)
  return new Float32Array(vertices)
}
