import { useEffect, useState } from 'react'
import samples from '../../contracts/demo.json'
import type { CrowdSnapshot, Session, Snapshot, Schedule } from './contracts'
export const sample = samples as unknown as { places: Snapshot; slots: Schedule[]; crowd: CrowdSnapshot }
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function explain(error: unknown) {
  return error instanceof ApiError ? error.message : 'Connection lost. Check the network and try again.'
}
export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  session?: Session,
  key?: string,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (session) headers['X-CSRF-Token'] = session.csrfToken
  if (key) headers['Idempotency-Key'] = key
  const response = await fetch('/api/v1' + path, {
    method,
    body: JSON.stringify(body),
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (response.status === 204) return undefined as T
  const value = await response.json().catch(() => null)
  if (!response.ok || !value)
    throw new ApiError(response.status, value?.message || 'Service unavailable. Try again shortly.')
  return value as T
}
export function useNetwork() {
  const [online, set] = useState(navigator.onLine)
  useEffect(() => {
    function sync() {
      set(navigator.onLine)
    }
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  return online
}
export function refresh() {
  window.dispatchEvent(new Event('roamiq-refresh'))
}
export function useFeed<T>(path: string | null, initial?: T, interval = 3000) {
  const [feed, set] = useState<{ path: string | null; data?: T; error?: Error; received?: number }>({
    path,
    data: initial,
  })
  useEffect(() => {
    if (!path) return
    let stopped = false,
      pending = false,
      queued = false
    const update = async () => {
      if (!navigator.onLine) return
      if (pending) {
        queued = true
        return
      }
      pending = true
      try {
        const data = await api<T>(path)
        if (!stopped) set({ path, data, received: Date.now() })
      } catch (err) {
        if (!stopped) set((old) => ({ ...(old.path === path ? old : {}), path, error: err as Error }))
      } finally {
        pending = false
        if (queued && !stopped) {
          queued = false
          void update()
        }
      }
    }
    void update()
    const timer = setInterval(update, interval)
    window.addEventListener('online', update)
    window.addEventListener('roamiq-refresh', update)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('online', update)
      window.removeEventListener('roamiq-refresh', update)
    }
  }, [path, interval])
  return feed.path === path ? feed : ({ path } as typeof feed)
}
