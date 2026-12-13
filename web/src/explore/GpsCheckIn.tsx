import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import type { GpsCheckInResult, Session } from '../contracts'
import { api, explain, refresh, useFeed } from '../data'

function deviceLocation() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 10000,
    })
  })
}

export function GpsCheckIn({
  placeId,
  count,
  windowMinutes,
  online,
  session,
}: {
  placeId: string
  count?: number
  windowMinutes: number
  online: boolean
  session?: Session | null
}) {
  const visitor = session?.role === 'visitor' ? session : null
  const status = useFeed<{ placeId: string | null }>(
    online && visitor ? '/crowd/geofence/status' : null,
    undefined,
    10000,
  )
  const active = status.data?.placeId === placeId
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function update(optIn: boolean) {
    if (!visitor || !online || busy) return
    setNote('')
    setBusy(true)
    try {
      let fix: { lng: number; lat: number; accuracy: number } | undefined
      if (optIn) {
        if (!window.isSecureContext || !navigator.geolocation) {
          setNote('Device location requires HTTPS or localhost and a browser with location support.')
          return
        }
        try {
          const { coords } = await deviceLocation()
          fix = { lng: coords.longitude, lat: coords.latitude, accuracy: coords.accuracy }
        } catch (error) {
          const { code } = error as GeolocationPositionError
          setNote(
            code === 1
              ? 'Location permission was denied. Allow location access to check in.'
              : 'Couldn’t get your location. Try again outdoors.',
          )
          return
        }
      }
      if (!mounted.current) return
      const result = await api<GpsCheckInResult>(
        '/crowd/geofence/ping',
        'POST',
        { placeId, optIn, ...fix },
        visitor,
      )
      setNote(
        optIn
          ? result.inside
            ? 'GPS check-in shared.'
            : 'You’re outside the GPS check-in area for this venue.'
          : 'GPS check-in ended.',
      )
      refresh()
    } catch (error) {
      setNote(explain(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="geo" aria-label="GPS crowd check-ins">
      <strong>
        {count === undefined
          ? 'Live GPS check-ins unavailable'
          : `${count} GPS check-in${count === 1 ? '' : 's'} in the last ${windowMinutes} minutes`}
      </strong>
      <span>Share your device location once to join the check-in count for {windowMinutes} minutes.</span>
      <div className="row wrap">
        <button className="btn" disabled={!online || !visitor || busy} onClick={() => update(true)}>
          <MapPin size={15} />
          {active ? 'Refresh GPS check-in' : 'Opt-in GPS check-in'}
        </button>
        {active && (
          <button className="btn" disabled={!online || busy} onClick={() => update(false)}>
            End GPS check-in
          </button>
        )}
      </div>
      {(busy || note) && <span role="status">{busy ? 'Updating GPS check-in…' : note}</span>}
    </section>
  )
}
