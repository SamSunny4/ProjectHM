import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
// MapLibre resolves a sibling module by default. Give Vite the entry so the worker and its imports ship offline.
setWorkerUrl(workerUrl)
