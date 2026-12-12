import type { Schedule, Slot, Place } from './contracts'
export const time = (stamp: string) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(new Date(stamp))
    .toUpperCase()
export const dateLabel = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(date))
export function istDay(stamp: string, offset = 0) {
  return new Date(Date.parse(stamp) + 19800000 + 86400000 * offset).toISOString().slice(0, 10)
}
export const price = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN')
export const available = (slot: Slot) =>
  slot.status === 'open' && !slot.dayBlocked && !slot.slotBlocked && slot.remaining > 0
export function quieter(place: Place, places: Place[], day: Schedule) {
  return places
    .filter(
      (p) =>
        p.bookable &&
        p.occupancy / p.capacity < place.occupancy / place.capacity &&
        day.slots.some((s) => s.placeId === p.id && available(s)),
    )
    .sort((a, b) => a.occupancy / a.capacity - b.occupancy / b.capacity)[0]
}
export function options(day: Schedule, placeId: string, pass: boolean) {
  const singles = day.slots.filter((s) => s.placeId === placeId)
  const pairs = day.passPairs
    .map((p) => ({ slots: p.slotIds.map((id) => day.slots.find((s) => s.id === id)!), total: p.pricePaise }))
    .filter((p) => p.slots.length === 2 && p.slots.every(Boolean))
  return (pass ? pairs : singles.map((s) => ({ slots: [s], total: s.pricePaise }))).map((o) => ({
    ...o,
    id: o.slots.map((s) => s.id).join('|'),
    wait: o.slots.reduce((sum, s) => sum + s.waitMin, 0),
    ok: o.slots.every(available),
  }))
}
export function recommended(times: ReturnType<typeof options>) {
  return times
    .filter((t) => t.ok)
    .sort((a, b) => a.wait - b.wait || a.slots[0].startsAt.localeCompare(b.slots[0].startsAt))[0]
}
export function randomUuid() {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
    if (typeof crypto.getRandomValues === 'function') {
      const b = crypto.getRandomValues(new Uint8Array(16))
      b[6] = (b[6] & 0x0f) | 0x40
      b[8] = (b[8] & 0x3f) | 0x80
      const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    }
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
