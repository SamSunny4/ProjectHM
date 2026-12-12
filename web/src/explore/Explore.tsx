import { useMemo, useState, useRef } from 'react'
import {
  Box,
  Building2,
  Clock,
  ChevronRight,
  ChevronUp,
  Footprints,
  Globe2,
  Headphones,
  MapPin,
  MessageSquareHeart,
  Search,
  Ticket,
  Users,
  X,
  Info,
  Trees,
} from 'lucide-react'
import type { CrowdRecord, ExploreProps, Level, StopId } from '../contracts'
import { PLACE_META, getQuieterAlternative } from './data'
import { TRIVANDRUM_SPOTS, type SpotCategory, type TrivandrumSpot } from './trivandrumSpots'
import { MapView, shortName } from './MapView'
import { Monument3DViewer } from './Monument3DViewer'
import { Suggestions } from './Suggestions'
import { usePark } from './park'
import { ZooGuide } from './ZooGuide'
import { CrowdRatingCard } from '../CrowdRating'
import './Explore.css'
export interface ExtendedExploreProps extends ExploreProps {
  suggestions?: boolean
  closeSuggestions?: () => void
  demoNow?: string
}
const SPOT_CATEGORIES: ReadonlyArray<'All' | SpotCategory> = [
  'All',
  'Museum Walk',
  'Heritage',
  'Museums & Science',
  'Coast & Lakes',
  'Sacred',
]

function sourceLabel(rec?: { source?: string; confidence?: number; estimated?: boolean }): {
  text: string
  tone: 'measured' | 'estimated' | 'simulated'
} {
  const src = rec?.source ?? 'simulation'
  const pct = rec?.confidence !== undefined ? ` · ${Math.round(rec.confidence * 100)}%` : ''
  if (src === 'qr_scan' && rec?.estimated === false) {
    return { text: `Measured · QR gate${pct}`, tone: 'measured' }
  }
  if (src === 'computer_vision') {
    return { text: `Estimated · YOLO CV${pct}`, tone: 'estimated' }
  }
  if (src === 'geofencing') {
    return { text: `Estimated · GPS geofence${pct}`, tone: 'estimated' }
  }
  if (src === 'prediction') {
    return { text: `Forecast · Random Forest${pct}`, tone: 'estimated' }
  }
  return { text: 'Simulated baseline', tone: 'simulated' }
}

function levelForRatio(occ: number, cap = 100, lowMax = 40, highMin = 75): Level {
  const pct = (occ / Math.max(1, cap)) * 100
  if (pct < lowMax) return 'Low'
  if (pct < highMin) return 'Moderate'
  return 'High'
}

export function Explore({
  suggestions,
  closeSuggestions,
  demoNow,
  places: base,
  onBook,
  onListen,
  asOf,
  isStale,
  availableIds,
  crowdRecords,
  session,
  online = true,
  onGeofencePing,
}: ExtendedExploreProps) {
  const park = usePark(base, crowdRecords?.find((r) => r.placeId === 'palace')?.source)
  const { places } = park
  const [zoo, openZoo] = useState(false)
  const [ratingOpen, setRatingOpen] = useState(false)
  const [scope, setScope] = useState<'walk' | 'city'>('walk')
  const [category, setCategory] = useState<'All' | SpotCategory>('All')
  const [selectedId, setSelectedId] = useState<StopId>(() => places[0]?.id ?? 'napier')
  const [selectedCitySpotId, setSelectedCitySpotId] = useState<string>('napier')
  const [show3DModal, setShow3DModal] = useState<boolean>(false)
  const [modalTab, setModalTab] = useState<'3d' | 'inside'>('3d')
  const [query, setQuery] = useState<string>('')
  const [geoState, setGeoState] = useState<{ optIn: boolean; busy: boolean; note: string }>({
    optIn: false,
    busy: false,
    note: '',
  })
  const effectiveSelectedId = useMemo<StopId>(() => {
    if (places.some((p) => p.id === selectedId)) return selectedId
    return places[0]?.id ?? 'napier'
  }, [places, selectedId])

  const selectedPlace = useMemo(
    () => places.find((p) => p.id === effectiveSelectedId) ?? places[0],
    [places, effectiveSelectedId],
  )

  const crowdByPlace = useMemo(() => {
    const map = new Map<string, CrowdRecord>()
    for (const r of crowdRecords ?? []) map.set(r.placeId, r)
    return map
  }, [crowdRecords])

  const liveCitySpots = useMemo(() => {
    return TRIVANDRUM_SPOTS.map((spot) => {
      const live = crowdByPlace.get(spot.id)
      const local = places.find((p) => p.id === spot.id)
      if (local && spot.id === 'palace')
        return {
          ...spot,
          syntheticOccupancy: local.occupancy,
          capacity: local.capacity,
          syntheticLevel: local.level,
          syntheticWaitMin: local.waitMin,
        }
      if (!live) return spot
      return {
        ...spot,
        syntheticOccupancy: live.count,
        capacity: live.capacity,
        syntheticWaitMin: places.find((p) => p.id === spot.id)?.waitMin ?? spot.syntheticWaitMin,
        syntheticLevel: levelForRatio(
          live.count,
          live.capacity,
          live.thresholds?.lowMaxPct ?? 40,
          live.thresholds?.moderateMaxPct ?? 75,
        ),
      }
    })
  }, [crowdByPlace, places])

  const quieter = useMemo(
    () => getQuieterAlternative(selectedPlace, places, availableIds),
    [selectedPlace, places, availableIds],
  )

  const toggleGeofenceOptIn = async (placeId: string, fallbackLng: number, fallbackLat: number) => {
    if (!onGeofencePing || geoState.busy) return
    const nextOptIn = !geoState.optIn
    setGeoState({ optIn: geoState.optIn, busy: true, note: '' })
    let lng = fallbackLng
    let lat = fallbackLat
    if (nextOptIn && typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 2000 }),
        )
        lng = pos.coords.longitude
        lat = pos.coords.latitude
      } catch {
        // Headless or denied geolocation falls back to the open-space demo anchor.
      }
    }
    try {
      const res = await onGeofencePing({ placeId, optIn: nextOptIn, lng, lat })
      setGeoState({
        optIn: nextOptIn,
        busy: false,
        note: nextOptIn
          ? `GPS opt-in active (${res?.inside ? 'inside zone' : 'near zone'}) · ${res?.count ?? ''}`
          : 'GPS check-in stopped',
      })
    } catch {
      setGeoState({ optIn: geoState.optIn, busy: false, note: 'Geofence update failed' })
    }
  }

  const [focus, setFocus] = useState<{ lng: number; lat: number }>()
  const [searching, setSearching] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const directory = useRef<HTMLDivElement>(null)
  const city = scope === 'city'
  const spots = useMemo(
    () => liveCitySpots.filter((s) => category === 'All' || s.category === category),
    [liveCitySpots, category],
  )
  const active = city
    ? (spots.find((s) => s.id === selectedCitySpotId) ?? spots[0])
    : liveCitySpots.find((s) => s.id === effectiveSelectedId)!
  const source = sourceLabel(crowdByPlace.get(active.id) ?? (!city ? selectedPlace : undefined))
  const search = query.trim().toLowerCase()
  const matches = liveCitySpots
    .filter((s) => (s.name + ' ' + s.area + ' ' + s.category).toLowerCase().includes(search))
    .slice(0, 6)
  function closeSearch() {
    setSearching(false)
    setQuery('')
    input.current?.blur()
  }
  function switchScope(next: 'walk' | 'city') {
    setScope(next)
    setCategory('All')
    setExpanded(false)
    setFocus(undefined)
    closeSearch()
    setSelectedCitySpotId(effectiveSelectedId)
    sheet.current?.scrollTo(0, 0)
  }
  function selectCity(spot: TrivandrumSpot) {
    setSelectedCitySpotId(spot.id)
    setExpanded(false)
    setFocus({ lng: spot.lng, lat: spot.lat })
    sheet.current?.scrollTo(0, 0)
  }
  function selectStop(id: StopId) {
    const target = places.find((p) => p.id === id)
    setSelectedId(id)
    setFocus(target ? { lng: target.lng, lat: target.lat } : undefined)
    sheet.current?.scrollTo(0, 0)
  }
  function choose(spot: TrivandrumSpot) {
    switchScope(spot.coreStopId ? 'walk' : 'city')
    if (spot.coreStopId) selectStop(spot.coreStopId)
    else selectCity(spot)
  }
  function viewer(tab: '3d' | 'inside') {
    setModalTab(tab)
    setShow3DModal(true)
  }
  const viewButtons =
    active.id === 'zoo' ? (
      <button className="btn primary" onClick={() => openZoo(true)}>
        <Trees size={18} /> Zoo map · Find quiet exhibits
      </button>
    ) : (
      <div className="view-buttons">
        <button onClick={() => viewer('inside')}>
          <Building2 />
          Inside
        </button>
        <button onClick={() => viewer('3d')}>
          <Box />
          3D
        </button>
      </div>
    )
  const visit = (
    <details className="visit-info" key={active.id}>
      <summary>
        <Info size={17} />
        {active.timings ? 'Hours & visitor information' : 'Visitor information'}
        <ChevronRight size={17} />
      </summary>
      <p>{active.era}</p>
      {active.timings && <p>{active.timings}</p>}
      {active.closedDay && <p>{active.closedDay}</p>}
      {active.officialFee && <p>{active.officialFee}</p>}
      {active.transit && <p>{active.transit}</p>}
      {active.sourceUrl && (
        <a href={active.sourceUrl} target="_blank" rel="noreferrer">
          View location on Mapcarta
        </a>
      )}
    </details>
  )
  const stop = active.coreStopId
  const actions = stop && (
    <div className="riq-actions">
      {places.find((p) => p.id === stop)?.bookable && (
        <button className="btn primary" onClick={() => onBook(stop)}>
          <Ticket size={18} />
          Book Timed Entry
        </button>
      )}
      <button className="btn" onClick={() => onListen(stop)}>
        <Headphones size={18} />
        Audio guide
      </button>
    </div>
  )
  const activeThresholds = crowdByPlace.get(active.id)?.thresholds ?? (!city ? selectedPlace.thresholds : undefined)
  const level = city ? active.syntheticLevel : selectedPlace.level
  const count = city ? active.syntheticOccupancy : selectedPlace.occupancy
  const capacity = city ? (crowdByPlace.get(active.id)?.capacity ?? 100) : selectedPlace.capacity
  const stats = (
    <div className={'crowd ' + level}>
      <div className="crowd-line">
        <strong>
          <Users size={16} />
          {level}
          <span> crowd</span>
        </strong>
        <span>
          {count}/{capacity}
        </span>
        <span className="wait">
          <Clock size={15} />
          {city ? active.syntheticWaitMin : selectedPlace.waitMin} min wait
        </span>
      </div>
      <div className="crowd-meter">
        <div style={{ width: Math.min(100, (count / Math.max(1, capacity)) * 100) + '%' }} />
      </div>
      <div className="riq-source-pill" title={asOf}>
        {isStale ? 'Last known · ' : ''}
        {active.id === 'palace' && park.enabled
          ? park.sample.cameraLabel === 'Synthetic' && park.sample.wifiLabel === 'Synthetic'
            ? 'Simulated baseline · Dynamic park'
            : park.sample.cameraLabel + ' + Wi-Fi ' + park.sample.wifiLabel
          : source.text}
        {activeThresholds &&
          (activeThresholds.lowMaxPct !== 40 || activeThresholds.moderateMaxPct !== 75) &&
          ` · High ≥ ${activeThresholds.moderateMaxPct}%`}
      </div>
    </div>
  )
  return (
    <section
      className={'riq-explore' + (expanded ? ' is-expanded' : '')}
      aria-label="Trivandrum Heritage Walk Crowd Map"
    >
      {zoo && <ZooGuide close={() => openZoo(false)} />}
      <MapView
        park={park}
        viewerOpen={show3DModal || zoo}
        city={city}
        selected={active.id}
        places={places}
        spots={spots}
        focus={focus}
        onSelect={(id) => {
          const spot = spots.find((s) => s.id === id)
          if (city) {
            if (spot) selectCity(spot)
          } else selectStop(id as StopId)
        }}
      >
        <div className={'map-bar' + (searching ? ' searching' : '')}>
          <div
            className="place-search"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) closeSearch()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') closeSearch()
            }}
          >
            <button
              tabIndex={-1}
              className="search-toggle"
              aria-label="Search places"
              onClick={() => {
                input.current?.focus()
              }}
            >
              <Search size={19} />
            </button>
            <input
              ref={input}
              type="search"
              aria-label="Search attractions, museums, routes"
              placeholder="Search museums and attractions"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setSearching(true)
              }}
              onFocus={() => setSearching(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matches[0]) choose(matches[0])
              }}
            />
            {searching && (
              <button aria-label="Close search" onClick={closeSearch}>
                <X size={17} />
              </button>
            )}
            {searching && (
              <div className="search-menu">
                {!matches.length && <p role="status">No places found. Try another name or area.</p>}
                {matches.map((s) => (
                  <button
                    key={s.id}
                    onPointerDown={(e) => {
                      if (e.pointerType === 'mouse') e.preventDefault()
                    }}
                    onClick={() => choose(s)}
                  >
                    <MapPin size={16} />
                    {s.name}
                    <b className={s.syntheticLevel}>{s.syntheticOccupancy}</b>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mode-switch" role="group" aria-label="Explore scope">
            <button aria-pressed={!city} onClick={() => switchScope('walk')}>
              <Footprints />
              Museum Walk
            </button>
            <button aria-pressed={city} onClick={() => switchScope('city')}>
              <Globe2 />
              All Trivandrum
            </button>
          </div>
        </div>
      </MapView>
      <aside
        ref={sheet}
        className="riq-sheet"
        aria-label={city ? 'All Thiruvananthapuram spots' : 'Selected landmark details'}
      >
        <button
          className="sheet-toggle"
          aria-expanded={expanded}
          aria-label={expanded ? 'Show map' : 'Expand place details'}
          onClick={() => {
            setExpanded(!expanded)
            sheet.current?.scrollTo(0, 0)
          }}
        >
          <ChevronUp size={18} />
        </button>
        <header className="walk-head">
          <h1>{city ? 'Trivandrum' : 'Museum Quarter'}</h1>
          <div>
            <Footprints size={16} />
            {city ? 'Kerala, India' : places.length + ' stops · 0.95 km · 14 min walk'}
          </div>
        </header>
        {!city ? (
          <div className="walk-content">
            <div className="riq-stop-tabs" role="tablist" aria-label="Walk stops">
              {places.map((p) => (
                <button
                  role="tab"
                  key={p.id}
                  aria-selected={p.id === effectiveSelectedId}
                  onClick={() => selectStop(p.id)}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                    const offset = e.key === 'ArrowLeft' ? -1 : 1
                    const next = (places.indexOf(p) + offset + places.length) % places.length
                    selectStop(places[next].id)
                    e.currentTarget.parentElement?.querySelectorAll('button')[next].focus()
                  }}
                >
                  <span>{PLACE_META[p.id].order}</span>
                  {p.id === 'napier' ? 'Napier' : shortName[p.id]}
                </button>
              ))}
            </div>
            <div className="riq-card-main">
              <div className="venue-photo">
                <img
                  key={active.id}
                  src={'/map/' + active.id + '-hero.jpg'}
                  alt={selectedPlace.name}
                  onError={(e) => {
                    const fallback = PLACE_META[effectiveSelectedId].imageUrl
                    if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback
                  }}
                />
                {viewButtons}
              </div>
              <div className="venue-heading">
                <h2>{selectedPlace.name}</h2>
                <div>
                  <MapPin size={15} />
                  {PLACE_META[effectiveSelectedId].subtitle}
                </div>
              </div>
              {stats}
            </div>
            {actions}
            {!selectedPlace.bookable && (
              <div className="geo">
                <span>Free grounds entry · No ticket needed</span>
                {onGeofencePing && (
                  <button
                    className="btn"
                    disabled={geoState.busy}
                    onClick={() =>
                      toggleGeofenceOptIn(selectedPlace.id, selectedPlace.lng, selectedPlace.lat)
                    }
                  >
                    <MapPin size={15} />
                    {geoState.optIn ? 'Leave GPS geofence' : 'Opt-in GPS check-in'}
                  </button>
                )}
                {geoState.note && <span role="status">{geoState.note}</span>}
              </div>
            )}
            {quieter && (
              <button className="riq-quieter-box" onClick={() => selectStop(quieter.place.id)}>
                <img src={'/map/' + quieter.place.id + '-hero.jpg'} alt="" />
                <span>
                  <small>Quieter nearby · {quieter.place.waitMin} min wait</small>
                  <strong>{quieter.place.name}</strong>
                </span>
                <ChevronRight size={18} />
              </button>
            )}
            {visit}
            {session && ['napier', 'gallery', 'zoo', 'palace'].includes(active.id) && (
              <div className="stack">
                <button className="btn" onClick={() => setRatingOpen((v) => !v)}>
                  <MessageSquareHeart size={16} />
                  {ratingOpen ? 'Hide crowd rating' : 'Visited? Rate actual crowd'}
                </button>
                {ratingOpen && (
                  <CrowdRatingCard
                    key={active.id}
                    placeId={active.id}
                    placeName={selectedPlace.name}
                    session={session}
                    online={online}
                    compact
                  />
                )}
              </div>
            )}
            <button className="garden-link" onClick={() => openZoo(true)}>
              <Trees size={17} />
              Zoo & Gardens
              <ChevronRight size={17} />
            </button>
          </div>
        ) : (
          <>
            <div className="categories" role="group" aria-label="Spot categories">
              <select
                aria-label="Spot categories"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as typeof category)
                  setFocus(undefined)
                }}
              >
                {SPOT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All categories' : c}
                  </option>
                ))}
              </select>
              <button onClick={() => directory.current?.scrollIntoView({ block: 'start' })}>
                {spots.length} places <ChevronRight size={15} />
              </button>
            </div>
            <div className="city-detail">
              <h2>{active.name}</h2>
              <small>
                {active.category} · {active.area}
              </small>
              {stats}
              <p>{active.summary}</p>
              {viewButtons}
              {actions}
              {visit}
              {session && ['napier', 'gallery', 'zoo', 'palace'].includes(active.id) && (
                <div className="stack">
                  <button className="btn" onClick={() => setRatingOpen((v) => !v)}>
                    <MessageSquareHeart size={16} />
                    {ratingOpen ? 'Hide crowd rating' : 'Visited? Rate actual crowd'}
                  </button>
                  {ratingOpen && (
                    <CrowdRatingCard
                      key={active.id}
                      placeId={active.id}
                      placeName={active.name}
                      session={session}
                      online={online}
                      compact
                    />
                  )}
                </div>
              )}
            </div>
            <div
              ref={directory}
              className="spot-list"
              role="region"
              aria-label="Thiruvananthapuram landmarks"
            >
              {spots.map((s) => (
                <button key={s.id} aria-pressed={active.id === s.id} onClick={() => selectCity(s)}>
                  <span>
                    {s.name}
                    <small>{s.area}</small>
                  </span>
                  <b className={s.syntheticLevel}>{s.syntheticOccupancy}</b>
                </button>
              ))}
            </div>
          </>
        )}
      </aside>
      {suggestions && closeSuggestions && demoNow && (
        <Suggestions
          origin={active}
          spots={liveCitySpots}
          stamp={demoNow}
          close={closeSuggestions}
          choose={choose}
          stale={isStale}
        />
      )}
      {show3DModal && (
        <Monument3DViewer
          level={level}
          spotId={active.id}
          kind={active.model3d}
          title={active.name}
          subtitle={active.area + ' · ' + active.era}
          initialTab={modalTab}
          onClose={() => setShow3DModal(false)}
        />
      )}
    </section>
  )
}
export default Explore
