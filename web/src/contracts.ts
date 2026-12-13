export type StopId = 'napier' | 'gallery' | 'palace'
export type Level = 'Low' | 'Moderate' | 'High'
export type Locale = 'en-IN' | 'ml-IN'
export type CrowdSource = 'qr_scan' | 'computer_vision' | 'geofencing' | 'prediction' | 'simulation'
export type CrowdDataClass = 'measured' | 'estimated' | 'simulated'
export interface CrowdThresholds {
  lowMaxPct: number
  moderateMaxPct: number
}
export interface CrowdRecord {
  placeId: string
  name?: string
  locationType?: string
  count: number
  capacity: number
  occupancyPercent: number
  level?: Level
  thresholds?: CrowdThresholds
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
  gpsCheckIns?: GpsCheckIns
}
export interface GpsCheckIns {
  windowMinutes: number
  byPlace: Record<string, number>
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
    feedbackSamples?: number
    lastFeedbackAt?: string | null
    mae: number
    trainedOn: string
  }
  forecasts: CrowdForecastItem[]
}
export interface CrowdFeedbackItem {
  id: number
  ticketId?: string | null
  placeId: string
  visitDay: string
  visitHour: number
  rating: number
  reportedOccupancyPercent: number
  comment?: string | null
  createdAt: string
}
export interface PendingRatingTicket {
  ticketId: string
  bookingRef: string
  placeId: string
  status: string
  startsAt: string
  endsAt: string
  exitedAt?: string | null
}
export interface CrowdFeedbackStatus {
  totalRatings: number
  summary: Record<
    string,
    {
      placeId: string
      count: number
      avgRating: number
      avgOccupancyPercent: number
      latestRating: number | null
      latestOccupancyPercent: number | null
      latestAt: string | null
    }
  >
  recent: Array<{
    id: number
    placeId: string
    rating: number
    reportedOccupancyPercent: number
    comment?: string | null
    visitDay: string
    visitHour: number
    author: string
    createdAt: string
  }>
  pendingTickets: PendingRatingTicket[]
  myFeedback: CrowdFeedbackItem[]
}
export interface CrowdFeedbackSubmitResponse {
  ok: boolean
  feedback: CrowdFeedbackItem
  thresholds?: CrowdThresholds
  model: CrowdForecastResponse['model']
  forecast: CrowdForecastItem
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
export interface GpsCheckInResult {
  placeId: string
  inside: boolean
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
  openingTime?: string
  closingTime?: string
  thresholds?: CrowdThresholds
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
  session?: Session | null
  online?: boolean
  gpsCheckIns?: GpsCheckIns
  gpsLive?: boolean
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
export interface LocationHours {
  openingTime: string
  closingTime: string
}
export interface BookingRules {
  closedWeekdays: number[]
  maxDaysAhead: number
  minNoticeMinutes: number
  salesPaused: boolean
  passEnabled: boolean
  locationHours?: Record<string, LocationHours>
  revision: number
}
export interface Snapshot {
  bookingRules?: BookingRules
  clockMode?: 'live' | 'simulated'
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
  status:
    | 'open'
    | 'full'
    | 'blocked'
    | 'expired'
    | 'notice_required'
    | 'sales_paused'
    | 'outside_window'
    | 'outside_hours'
    | 'weekly_closure'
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
  bookingRules?: BookingRules
  date: string
  slots: Slot[]
  passPairs: Array<{ slotIds: string[]; pricePaise: number }>
  agentRecommendation?: AgentRecommendation | null
}
export interface Ticket extends Pick<Slot, 'placeId' | 'startsAt' | 'endsAt'> {
  id?: string
  bookingRef?: string
  slotId: string
  status: 'issued' | 'entered' | 'exited' | 'cancelled' | 'invalid'
  invalidReason?: string | null
  exitedAt?: string | null
  crowdRating?: number | null
  qrToken?: string | null
}
export interface Booking {
  ref: string
  product: 'single' | 'pass'
  totalPaise: number
  status: 'confirmed' | 'cancelled' | 'invalid'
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
  role: 'visitor' | 'operator' | 'staff'
  visitorId?: string
  csrfToken: string
  authenticated?: boolean
  username?: string | null
  displayName?: string | null
}
export interface StaffMember {
  id: string
  username: string
  displayName: string
  role: 'staff'
  active: boolean
  createdAt: string
  scanCount: number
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
