import { useEffect, useMemo, useState } from 'react'
import type { Place, Level } from '../contracts'
import { density } from '../counter/count'

export function parkSample(ms: number, capacity: number, people: number | null, clients: number | null) {
  const tick = Math.floor(ms / 4000)
  const hour = new Date(ms + 19800000).getUTCHours()
  const base = 0.32 + 0.39 * Math.exp(-(((hour - 17) / 5) ** 2))
  const cameraCap = Math.round(capacity * 0.6)
  const camera =
    people ?? Math.round(cameraCap * (base + 0.15 * Math.sin(tick * 0.39) + 0.06 * Math.cos(tick * 0.91)))
  const wifi = clients ?? Math.round((capacity - cameraCap) * (base + 0.17 * Math.cos(tick * 0.33)))
  const total = camera + wifi
  return {
    camera,
    wifi,
    total,
    capacity,
    cameraCap,
    level: density(total, capacity)?.level as Level,
    percent: density(total, capacity)?.percent,
    cameraLabel: people === null ? 'Synthetic' : 'YOLOX',
    wifiLabel: clients === null ? 'Synthetic' : 'Local estimate',
    grounds: {
      napier: Math.round(14 + 6 * Math.sin(tick * 0.25)),
      gallery: Math.round(12 + 5 * Math.cos(tick * 0.3)),
      palace: total,
    },
  }
}
export function usePark(base: Place[], primary?: string) {
  const [ms, clock] = useState(Date.now)
  const [camera, setCamera] = useState<number | null>(null)
  const [wifi, setWifi] = useState<number | null>(null)
  useEffect(() => {
    const timer = setInterval(() => clock(Date.now()), 4000)
    return () => clearInterval(timer)
  }, [])
  const site = base.find((p) => p.id === 'palace')
  const enabled = !!site && !site.bookable && (primary ?? site.source ?? 'simulation') === 'simulation'
  const sample = useMemo(
    () => parkSample(ms, site?.capacity ?? 100, camera, wifi),
    [ms, site?.capacity, camera, wifi],
  )
  const places = useMemo(
    () =>
      enabled
        ? base.map((p) =>
            p === site
              ? { ...p, occupancy: sample.total, occupancyPercent: sample.percent, level: sample.level }
              : p,
          )
        : base,
    [base, site, enabled, sample],
  )
  return {
    sample,
    places,
    enabled,
    setCamera,
    setWifi,
    grounds: enabled ? sample.grounds : { ...sample.grounds, palace: site?.occupancy ?? 0 },
  }
}
export type Park = ReturnType<typeof usePark>
