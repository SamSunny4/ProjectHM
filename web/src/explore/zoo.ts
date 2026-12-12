// Board pixels. Separate label anchors from path stops.
const habitats = [
  ['Lion-tailed macaque', 650, 1095, 24, 58, 601, 1022],
  ['Nilgiri langur', 448, 1010, 22, 42, 397, 1050],
  ['Aquatic aviary', 393, 818, 32, 33, 318, 842],
  ['Sloth bear', 550, 713, 22, 51, 514, 718],
  ['Lion', 559, 544, 24, 74, 519, 565],
  ['Emu', 609, 407, 20, 38, 582, 431],
  ['Rhino', 414, 160, 22, 61, 458, 275],
  ['Hippo', 612, 268, 28, 52, 550, 211],
  ['Spotted deer', 886, 150, 36, 41, 814, 211],
  ['Gaur', 795, 300, 24, 39, 756, 459],
  ['Blackbuck', 963, 410, 22, 43, 857, 363],
  ['Leopard', 749, 529, 18, 68, 710, 542],
  ['Tiger', 881, 637, 30, 79, 826, 655],
  ['Crocodiles', 747, 753, 28, 56, 845, 752],
  ['Butterfly park', 913, 847, 20, 32, 856, 937],
  ['Ostrich', 956, 975, 25, 46, 923, 900],
] as const
export const entrance = habitats.length
export const stops: number[][] = [
  ...habitats.map((h) => [h[5], h[6]]),
  [709, 989],
  // 17 onwards are bends and junctions
  [527, 1042],
  [359, 1105],
  [303, 1223],
  [162, 1240],
  [153, 1193],
  [227, 1113],
  [302, 1069],
  [305, 936],
  [270, 985],
  [497, 961],
  [514, 827],
  [385, 751],
  [512, 659],
  [548, 413],
  [560, 374],
  [511, 296],
  [515, 264],
  [652, 185],
  [697, 213],
  [728, 253],
  [824, 262],
  [851, 296],
  [798, 433],
  [695, 495],
  [615, 462],
  [846, 528],
  [963, 580],
  [968, 620],
  [959, 805],
  [813, 955],
  [724, 969],
  [699, 614],
  [779, 628],
  [836, 680],
  [908, 921],
  [333, 890],
  [415, 938],
  [463, 950],
  [284, 1234],
  [407, 1045],
  [453, 1009],
  [539, 312],
  [530, 482],
  [681, 159],
  [729, 167],
  [626, 608],
  [578, 641],
  [945, 853],
  [387, 1101],
  [319, 1195],
]
const paths = [
  [16, 0, 17, 65, 18, 66, 19, 55, 20, 21, 22, 23, 1, 56, 57, 26, 27, 3, 29, 4, 59, 30, 31, 58, 32, 6],
  [23, 25, 24, 2, 28, 29],
  [24, 52, 53, 54, 26],
  [32, 33, 7, 34, 60, 61, 8, 37, 38, 10, 39, 9, 40, 41, 5, 31],
  [34, 35, 36, 37],
  [40, 11, 48, 49, 12, 50, 13, 14, 46, 47, 16],
  [40, 42, 43, 44, 45, 64, 15, 51, 14],
  [48, 62, 63, 29],
]
const edges = stops.map(() => new Set<number>())
for (const path of paths)
  path.slice(1).forEach((b, i) => {
    const a = path[i]
    edges[a].add(b)
    edges[b].add(a)
  })
export function zooCrowd(ms: number) {
  const tick = Math.floor(ms / 5000)
  return habitats.map(([species, x, y, capacity, base], index) => {
    const ratio = (base + 23 * Math.sin(tick * 0.28 + index * 2.2) + 6 * Math.cos(tick * 0.61 + index)) / 100
    const count = Math.max(1, Math.min(capacity, Math.round(capacity * ratio)))
    return { species, x, y, capacity, count, index, percent: Math.round((count * 100) / capacity) }
  })
}
// Pixel distances rank routes only. They are not measurements in metres.
export function routesFrom(start: number) {
  const routes = stops.map(() => ({ distance: Infinity, path: [] as number[] }))
  routes[start] = { distance: 0, path: [start] }
  const pending = new Set(stops.map((_, i) => i))
  while (pending.size) {
    const a = [...pending].reduce((i, j) => (routes[i].distance < routes[j].distance ? i : j))
    pending.delete(a)
    for (const b of edges[a]) {
      const distance = routes[a].distance + Math.hypot(stops[a][0] - stops[b][0], stops[a][1] - stops[b][1])
      if (distance < routes[b].distance) routes[b] = { distance, path: [...routes[a].path, b] }
    }
  }
  return routes
}
export function quietChoice(
  rows: ReturnType<typeof zooCrowd>,
  from: number,
  visited: number[],
  routes = routesFrom(from),
) {
  const options = rows.filter(
    (r) => r.index !== from && !visited.includes(r.index) && Number.isFinite(routes[r.index].distance),
  )
  const score = (r: (typeof rows)[number]) => r.percent + routes[r.index].distance / 100
  return options.sort((a, b) => score(a) - score(b))[0]
}
