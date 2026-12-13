import type { Booking } from '../contracts'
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
  autoAi?: boolean
}
export const defaults: Preferences = {
  budget: -1,
  minutes: 60,
  distance: 5,
  interest: 'Any',
  ratings: {},
  autoAi: false,
}

export interface AutoPreferenceResult {
  preferences: Preferences
  bookingCount: number
  ticketCount: number
  learnedTopics: string[]
  learnedPlaces: string[]
  inferredRatings: Record<string, number>
  summary: string
}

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
export function inferPreferencesFromBookings(
  bookings: Booking[],
  origin: TrivandrumSpot,
  spots: TrivandrumSpot[] = TRIVANDRUM_SPOTS,
): AutoPreferenceResult {
  if (!bookings.length) {
    return {
      preferences: { ...defaults, autoAi: true },
      bookingCount: 0,
      ticketCount: 0,
      learnedTopics: [],
      learnedPlaces: [],
      inferredRatings: {},
      summary: 'No previous bookings found yet.',
    }
  }

  const spotById = new Map(spots.map((s) => [s.id, s]))
  const topicWeights = new Map<string, number>()
  const placeSignals = new Map<string, number>()
  const positiveFares: number[] = []
  const positiveDistances: number[] = []
  const positiveMinutes: number[] = []
  let hasUnknownFare = false
  let ticketCount = 0

  bookings.forEach((booking, idx) => {
    const recency = Math.max(0.45, 1 - idx * 0.1)
    const bookingCancelled = booking.status === 'cancelled'
    for (const ticket of booking.tickets ?? []) {
      ticketCount++
      const spot = spotById.get(ticket.placeId)
      if (!spot) continue
      const cancelled = bookingCancelled || ticket.status === 'cancelled'
      let signal = cancelled ? -1 : 1
      if (!cancelled && ticket.crowdRating != null) {
        signal = ticket.crowdRating >= 4 ? 1.5 : ticket.crowdRating <= 2 ? -0.75 : 0.75
      } else if (!cancelled && (ticket.status === 'entered' || ticket.status === 'exited')) {
        signal = 1.35
      }
      const weight = signal * recency
      const topic = interest(spot)
      topicWeights.set(topic, (topicWeights.get(topic) ?? 0) + weight)
      placeSignals.set(spot.id, (placeSignals.get(spot.id) ?? 0) + weight)

      if (signal > 0) {
        const info = admission[spot.id]
        if (info) positiveFares.push(info.fare)
        else hasUnknownFare = true
        if (spot.id !== origin.id) {
          const dist = km(origin, spot)
          positiveDistances.push(dist)
          const walk = Math.ceil((dist * 60) / 4.5)
          positiveMinutes.push(walk + spot.syntheticWaitMin)
        }
      }
    }
  })

  const rankedTopics = [...topicWeights.entries()]
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
  const chosenInterest = rankedTopics[0]?.[0] ?? 'Any'

  const budgetOptions = [0, 20, 50, 100]
  const maxFare = positiveFares.length ? Math.max(...positiveFares) : -1
  const chosenBudget =
    hasUnknownFare || maxFare < 0 ? -1 : (budgetOptions.find((b) => b >= maxFare) ?? -1)

  const distanceOptions = [0.5, 1, 2, 5, 10]
  const maxDist = positiveDistances.length ? Math.max(...positiveDistances) : 5
  const chosenDistance = distanceOptions.find((d) => d >= maxDist) ?? -1

  const minuteOptions = [15, 30, 45, 60, 90, 120, 240]
  const maxMin = positiveMinutes.length ? Math.max(...positiveMinutes) : 60
  const chosenMinutes = minuteOptions.find((m) => m >= Math.max(30, maxMin)) ?? 240

  const inferredRatings: Record<string, number> = {}
  const learnedPlaces: string[] = []
  for (const [placeId, score] of placeSignals.entries()) {
    if (Math.abs(score) < 0.05) continue
    inferredRatings[placeId] = score > 0 ? 1 : -1
    if (score > 0) {
      const name = spotById.get(placeId)?.name
      if (name) learnedPlaces.push(name)
    }
  }

  const learnedTopics = rankedTopics.map(([topic]) => topic)
  const budgetText = chosenBudget < 0 ? 'Any price' : chosenBudget === 0 ? 'Free only' : `Up to ₹${chosenBudget}`
  const summary =
    learnedTopics.length > 0
      ? `AI learned from ${bookings.length} ${bookings.length === 1 ? 'booking' : 'bookings'}${learnedPlaces.length ? ` (${learnedPlaces.join(', ')})` : ''} → ${chosenInterest} · ${budgetText}`
      : `Analyzed ${bookings.length} past ${bookings.length === 1 ? 'booking' : 'bookings'}`

  return {
    preferences: {
      budget: chosenBudget,
      minutes: chosenMinutes,
      distance: chosenDistance,
      interest: chosenInterest,
      ratings: inferredRatings,
      autoAi: true,
    },
    bookingCount: bookings.length,
    ticketCount,
    learnedTopics,
    learnedPlaces,
    inferredRatings,
    summary,
  }
}

export function recommend(
  origin: TrivandrumSpot,
  spots: TrivandrumSpot[],
  prefs: Preferences,
  stamp: string,
  bookings: Booking[] = [],
) {
  const now = new Date(Date.parse(stamp) + 330 * 60000)
  const start = now.getUTCHours() * 60 + now.getUTCMinutes()
  const day = now.getUTCDay()
  const mergedRatings =
    prefs.autoAi && bookings.length > 0
      ? { ...inferPreferencesFromBookings(bookings, origin, spots).inferredRatings, ...prefs.ratings }
      : prefs.ratings
  const personal = personalModel(mergedRatings)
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
