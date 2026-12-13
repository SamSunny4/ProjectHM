export const size = 416
export type Box = { x: number; y: number; width: number; height: number; score: number }

function overlap(a: Box, b: Box) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  const area = Math.max(0, w) * Math.max(0, h)
  return area / (a.width * a.height + b.width * b.height - area)
}

// YOLOX Nano's raw COCO output is ordered by stride and then by grid row.
// Class 0 is "person". Ignore detections in the right/bottom letterbox.
export function people(data: Float32Array, width: number, height: number) {
  const boxes: Box[] = []
  let i = 0
  for (const stride of [8, 16, 32]) {
    for (let row = 0; row < size / stride; row++) {
      for (let col = 0; col < size / stride; col++, i += 85) {
        const score = data[i + 4] * data[i + 5]
        if (score < 0.35) continue
        const cx = (data[i] + col) * stride
        const cy = (data[i + 1] + row) * stride
        if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue
        const dx = (Math.exp(data[i + 2]) * stride) / 2
        const dy = (Math.exp(data[i + 3]) * stride) / 2
        const x = Math.max(0, cx - dx),
          y = Math.max(0, cy - dy)
        boxes.push({
          x,
          y,
          width: Math.min(width, cx + dx) - x,
          height: Math.min(height, cy + dy) - y,
          score,
        })
      }
    }
  }
  const kept: Box[] = []
  for (const box of boxes.sort((a, b) => b.score - a.score)) {
    if (!kept.some((other) => overlap(box, other) > 0.45)) kept.push(box)
  }
  return kept
}

export function density(count: number | null, capacity: number) {
  if (count === null || !Number.isSafeInteger(capacity) || capacity < 1) return null
  const ratio = count / capacity
  return {
    percent: Math.round(ratio * 1000) / 10,
    level: ratio < 0.4 ? 'Low' : ratio < 0.75 ? 'Moderate' : 'High',
  }
}

export function wifiPeople(connections: number | null, excluded: number, perPerson: number) {
  if (
    connections === null ||
    !Number.isSafeInteger(connections) ||
    connections < 0 ||
    !Number.isSafeInteger(excluded) ||
    excluded < 0 ||
    !Number.isFinite(perPerson) ||
    perPerson <= 0
  )
    return null
  const estimate = Math.round(Math.max(0, connections - excluded) / perPerson)
  return Number.isSafeInteger(estimate) ? estimate : null
}

export function readHotspot(json: string, now: number) {
  const sample = JSON.parse(json)
  if (!Number.isSafeInteger(sample.at) || Math.abs(now - sample.at) > 15000)
    throw Error('Reading expired. Check the Wi-Fi scanner helper.')
  if (sample.state === 'LocationRequired')
    throw Error('Enable Windows Location services to scan nearby Wi-Fi connections.')
  if (sample.state !== 'On') throw Error('Wi-Fi scanner is off or unavailable.')
  const nearby = sample.nearby ?? sample.connections ?? sample.clients
  if (!Number.isSafeInteger(nearby) || nearby < 0) throw Error('Invalid nearby Wi-Fi count.')
  return nearby as number
}
