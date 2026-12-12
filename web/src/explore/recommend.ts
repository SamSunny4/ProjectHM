import { TRIVANDRUM_SPOTS, type TrivandrumSpot } from './trivandrumSpots'

// Adult counter admission and last entry windows from the local visitor guide.
// Not the simulated QR checkout price. Times are minutes since midnight IST.
type Admission = { fare: number; windows: number[][]; daily?: boolean; wed?: number[][] }
const museum = { windows: [[600, 990]], wed: [[780, 990]] }
const admission: Record<string, Admission> = {
  napier: { fare: 30, ...museum },
  gallery: { fare: 20, ...museum },
  palace: { fare: 0, windows: [[600, 1020]], daily: true },
  zoo: { fare: 40, windows: [[540, 990]] },
  planetarium: { fare: 90, windows: [[600, 1020]] },
  padmanabhaswamy: {
    fare: 0,
    daily: true,
    windows: [
      [210, 285],
      [390, 420],
      [510, 600],
      [630, 670],
      [1020, 1095],
      [1125, 1160],
    ],
  },
  kuthiramalika: {
    fare: 70,
    windows: [
      [510, 750],
      [900, 1020],
    ],
  },
  'vizhinjam-lighthouse': {
    fare: 10,
    windows: [
      [600, 750],
      [840, 1020],
    ],
  },
}
export const interests = ['Any', 'Museums & Science', 'Heritage', 'Outdoors', 'Coast & Lakes', 'Sacred']
function interest(s: TrivandrumSpot) {
  if (s.id === 'zoo' || s.id === 'palace') return 'Outdoors'
  return s.category === 'Museum Walk' ? 'Museums & Science' : s.category
}
export type Preferences = {
  budget: number
  minutes: number
  distance: number
  interest: string
  ratings: Record<string, number>
}
export const defaults: Preferences = { budget: -1, minutes: 60, distance: 5, interest: 'Any', ratings: {} }

// Binary logistic model. Rows are curated synthetic choices for cold start,
// not visitor records. Columns: fare, distance, time to entry, interest match,
// occupancy, missing fare, accepted. Continuous inputs normalized below.
const examples = [
  [0, 0.1, 0.2, 0, 0.15, 0, 1],
  [0.2, 0.2, 0.25, 0, 0.2, 0, 1],
  [0.4, 0.3, 0.5, 1, 0.6, 0, 1],
  [0.8, 0.4, 0.5, 1, 0.4, 0, 1],
  [0, 0.6, 0.6, 1, 0.3, 1, 1],
  [0, 0.2, 0.3, 1, 0.8, 1, 1],
  [0.6, 0.1, 0.15, 0, 0.3, 0, 1],
  [0, 0.1, 0.2, 0, 0.7, 0, 1],
  [0, 0.3, 0.45, 0, 0.15, 1, 1],
  [0.9, 0.4, 0.5, 0, 0.6, 0, 0],
  [0.3, 0.8, 0.9, 0, 0.3, 0, 0],
  [0, 0.9, 0.95, 0, 0.8, 1, 0],
  [0, 0.2, 0.8, 0, 0.95, 0, 0],
  [1, 0.8, 0.9, 1, 0.9, 0, 0],
  [0, 0.4, 0.6, 0, 0.35, 1, 0],
  [0.3, 0.1, 0.8, 0, 0.4, 0, 0],
  [0.5, 0.6, 0.6, 0, 0.6, 0, 0],
  [0, 0.1, 0.2, 0, 0.6, 1, 0],
]
function dot(w: number[], x: number[]) {
  return x.reduce((sum, v, i) => sum + v * w[i], 0)
}
function train() {
  const weights = Array(7).fill(0) as number[]
  for (let epoch = 0; epoch < 180; epoch++) {
    const gradient = weights.map((w) => -0.07 * w)
    for (const row of examples) {
      const x = [1, ...row.slice(0, 6)]
      const error = row[6] - 1 / (1 + Math.exp(-dot(weights, x)))
      x.forEach((v, i) => (gradient[i] += error * v))
    }
    gradient.forEach((v, i) => (weights[i] += 0.08 * v))
  }
  return weights
}
const base = train()

// Fit a local preference model on explicit feedback. A shared interest feature
// transfers each rating to similar venues. A venue feature remembers exceptions.
function personalModel(ratings: Preferences['ratings']) {
  const samples = TRIVANDRUM_SPOTS.filter((s) => Math.abs(ratings[s.id]) === 1)
  const weights = new Map<string, number>()
  const keys = (s: TrivandrumSpot) => [interest(s), s.id]
  const score = (s: TrivandrumSpot) => keys(s).reduce((sum, k) => sum + (weights.get(k) ?? 0), 0)
  for (let epoch = 0; epoch < 30; epoch++) {
    for (const s of samples) {
      const error = Number(ratings[s.id] > 0) - 1 / (1 + Math.exp(-score(s)))
      for (const k of keys(s)) weights.set(k, 0.98 * (weights.get(k) ?? 0) + 0.3 * error)
    }
  }
  return score
}
function km(a: TrivandrumSpot, b: TrivandrumSpot) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
export function recommend(
  origin: TrivandrumSpot,
  spots: TrivandrumSpot[],
  prefs: Preferences,
  stamp: string,
) {
  const now = new Date(Date.parse(stamp) + 330 * 60000)
  const start = now.getUTCHours() * 60 + now.getUTCMinutes()
  const day = now.getUTCDay()
  const personal = personalModel(prefs.ratings)
  return spots
    .flatMap((spot) => {
      if (spot.id === origin.id) return []
      const distance = km(origin, spot)
      if (prefs.distance >= 0 && distance > prefs.distance) return []
      const info = admission[spot.id]
      const fare = info?.fare
      if (prefs.budget >= 0 && (fare === undefined || fare > prefs.budget)) return []
      const walk = Math.ceil((distance * 60) / 4.5)
      let total = walk + spot.syntheticWaitMin
      if (info) {
        if (day === 1 && !info.daily) return []
        const windows = day === 3 && info.wed ? info.wed : info.windows
        const window = windows.find(
          ([open, close]) => Math.max(start + walk, open) + spot.syntheticWaitMin < close,
        )
        if (!window) return []
        total = Math.max(walk, window[0] - start) + spot.syntheticWaitMin
      }
      if (total > prefs.minutes || start + total >= 1440) return []
      const topic = interest(spot)
      const x = [
        1,
        (fare ?? 0) / 100,
        Math.min(distance / 3, 2),
        total / Math.max(prefs.minutes, 60),
        Number(topic === prefs.interest),
        spot.syntheticOccupancy / Math.max(1, spot.capacity ?? 100),
        Number(!info),
      ]
      const score = dot(base, x) + personal(spot)
      return [
        { spot, topic, score, distance, walk, total, fare, delay: total - walk - spot.syntheticWaitMin },
      ]
    })
    .sort((a, b) => b.score - a.score)
}
