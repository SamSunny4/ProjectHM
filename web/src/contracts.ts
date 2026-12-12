export type StopId = 'napier' | 'gallery' | 'palace'
export type Level = 'Low' | 'Moderate' | 'High'
export type Locale = 'en-IN' | 'ml-IN'
export interface Place {
  id: StopId
  name: string
  lng: number
  lat: number
  occupancy: number
  capacity: number
  level: Level
  waitMin: number
  bookable: boolean
}
export interface ExploreProps {
  asOf?: string
  isStale?: boolean
  availableIds?: StopId[]
  places: Place[]
  onBook: (id: StopId) => void
  onListen: (id: StopId) => void
}
export interface Walk {
  version: string
  routeUrl: string
  stops: Array<{
    id: StopId
    name: string
    sourceUrl: string
    imageUrl: string
    tracks: Record<Locale, { baseUrl: string; demoUrl?: string; transcript: string }>
  }>
}
export type Mount = (
  element: HTMLElement,
  options: { walk: Walk; stopId: StopId; locale: Locale },
) => () => void
export interface Snapshot {
  asOf: string
  demoNow: string
  places: Place[]
}
export interface Slot {
  id: string
  placeId: StopId
  startsAt: string
  endsAt: string
  capacity: number
  allocated: number
  remaining: number
  slotBlocked: boolean
  dayBlocked: boolean
  status: 'open' | 'full' | 'blocked' | 'expired'
  waitMin: number
  level: Level
  pricePaise: number
}
export interface Schedule {
  date: string
  slots: Slot[]
  passPairs: Array<{ slotIds: string[]; pricePaise: number }>
}
export interface Ticket extends Pick<Slot, 'placeId' | 'startsAt' | 'endsAt'> {
  slotId: string
  status: 'issued' | 'entered' | 'exited' | 'cancelled'
  qrToken?: string | null
}
export interface Booking {
  ref: string
  product: 'single' | 'pass'
  totalPaise: number
  status: 'confirmed' | 'cancelled'
  tickets: Ticket[]
  history?: Array<{
    actor: string
    action: string
    target: string
    reason: string
    at: string
    before: unknown
    after: unknown
  }>
}
export interface Session {
  role: 'visitor' | 'operator'
  csrfToken: string
}
export interface Metrics {
  events?: { mode: string }
  cdc?: { committed: number; unpublished: number }
  bookings: number
  pausedSlots: number
  acceptedScans: number
  rejectedScans: number
  latencyMs: number
  feedAgeSec: number
  alert: boolean
  cacheHits: number
}
export interface ScanResult {
  accepted: boolean
  reason: string
  occupancy: number
}
