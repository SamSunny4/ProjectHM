export type StopId = 'napier' | 'gallery' | 'palace'
export type Level = 'Low' | 'Moderate' | 'High'
export type Locale = 'en-IN' | 'ml-IN'
export type CrowdSource = 'qr_scan' | 'computer_vision' | 'geofencing' | 'prediction' | 'simulation'
export type CrowdDataClass = 'measured' | 'estimated' | 'simulated'
export interface CrowdRecord {
  placeId: string
  name?: string
  locationType?: string
  count: number
  capacity: number
  occupancyPercent: number
  source: CrowdSource
  confidence: number
  estimated: boolean
  dataClass?: CrowdDataClass
  timestamp: string
}
export interface CrowdSnapshot {
  asOf: string
  demoNow: string
  records: CrowdRecord[]
}
export interface CrowdDiagnostics {
  placeId: string
  name: string
  locationType: string
  primarySource: CrowdSource
  antiDoubleCounting: boolean
  primary: CrowdRecord
  observationsBySource: Record<string, CrowdRecord>
}
export interface CrowdForecastItem {
  placeId: string
  slotId?: string
  startsAt?: string
  endsAt?: string
  count: number
  capacity: number
  occupancyPercent: number
  predictedWaitMin: number
  level: Level
  source: 'prediction'
  confidence: number
  estimated: true
  timestamp: string
}
export interface CrowdForecastResponse {
  asOf: string
  demoNow: string
  date: string
  model: {
    algorithm: string
    trees: number
    trainingSamples: number
    validationSamples: number
    mae: number
    trainedOn: string
  }
  forecasts: CrowdForecastItem[]
}
export interface YoloRunResponse {
  accepted: boolean
  detector: string
  framesAnalyzed: number
  rawDetections: number
  zoneScale: number
  estimatedCount: number
  confidence: number
  videoSource?: string
  boxes?: Array<{ x: number; y: number; w: number; h: number }>
  annotatedImageBase64?: string
  primary: CrowdRecord
}
export interface GeofencePingResult {
  placeId: string
  optIn: boolean
  inside: boolean
  distanceMeters: number
  optInVisitors: number
  simulatedVisitors: number
  count: number
  source: 'geofencing'
  confidence: number
  estimated: boolean
  primary: CrowdRecord
}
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
  occupancyPercent?: number
  source?: CrowdSource
  confidence?: number
  estimated?: boolean
  dataClass?: CrowdDataClass
  timestamp?: string
}
export interface ExploreProps {
  asOf?: string
  isStale?: boolean
  availableIds?: StopId[]
  crowdRecords?: CrowdRecord[]
  onGeofencePing?: (payload: {
    placeId: string
    optIn: boolean
    lng?: number
    lat?: number
  }) => Promise<GeofencePingResult | void>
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
  forecastCount?: number
  forecastOccupancyPercent?: number
  forecastWaitMin?: number
  forecastLevel?: Level
  forecastConfidence?: number
  forecastSource?: 'prediction'
}
export interface AgentRecommendation {
  slotId: string
  placeId: StopId
  startsAt: string
  predictedOccupancyPercent: number
  predictedWaitMin: number
  confidence: number
  source: 'prediction'
  estimated: true
  reason: string
}
export interface Schedule {
  date: string
  slots: Slot[]
  passPairs: Array<{ slotIds: string[]; pricePaise: number }>
  agentRecommendation?: AgentRecommendation | null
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
  crowdCdc?: { committed: number; unpublished: number }
  crowdSources?: {
    attractions: number
    byDataClass: Record<string, number>
    sources: Record<string, { source: CrowdSource; dataClass: CrowdDataClass; confidence: number }>
  }
  forecastModel?: {
    algorithm: string
    trees: number
    trainingSamples: number
    validationSamples: number
    mae: number
    trainedOn: string
  }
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
