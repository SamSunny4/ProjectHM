import type { Place, StopId } from '../contracts'
import { crowdCountForLevel } from './data'

interface ExploreFallbackSvgProps {
  places: Place[]
  selectedId: StopId
  onSelect: (id: StopId) => void
}

const SVG_COORDS: Record<StopId, { x: number; y: number; badgeDy: number; shortName: string }> = {
  napier: { x: 226, y: 334, badgeDy: -44, shortName: 'Napier Museum' },
  gallery: { x: 222, y: 122, badgeDy: -42, shortName: 'Art Gallery' },
  palace: { x: 528, y: 186, badgeDy: -42, shortName: 'Kanakakkunnu' },
}

const LEVEL_COLORS = {
  Low: '#4ce6a6',
  Moderate: '#ffca65',
  High: '#ff7892',
} as const

const SVG_SILHOUETTES: ReadonlyArray<[number, number]> = [
  [-22, 22],
  [0, 26],
  [22, 22],
  [-38, 12],
  [38, 12],
  [-32, -16],
  [32, -16],
  [-12, 36],
  [12, 36],
  [-46, -2],
  [46, -2],
  [0, -28],
]

export function ExploreFallbackSvg({ places, selectedId, onSelect }: ExploreFallbackSvgProps) {
  return (
    <div className="riq-svg-fallback" role="region" aria-label="2D museum walk diagram">
      <svg
        viewBox="0 0 740 440"
        className="riq-svg-map"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Illustrative walking route connecting Napier Museum, Sree Chithra Art Gallery, and Kanakakkunnu Palace grounds"
      >
        <defs>
          <radialGradient id="riq-map-glow" cx="46%" cy="52%" r="60%">
            <stop offset="0%" stopColor="#16274b" />
            <stop offset="100%" stopColor="#070d1b" />
          </radialGradient>
          <filter id="riq-cyan-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        <rect width="740" height="440" fill="url(#riq-map-glow)" />

        {/* Museum & Kanakakkunnu green park zones */}
        <rect x="98" y="48" width="275" height="332" rx="22" fill="#0d2934" stroke="#18424d" strokeWidth="1.5" />
        <rect x="412" y="96" width="242" height="236" rx="22" fill="#0f2c35" stroke="#18424d" strokeWidth="1.5" />

        {/* Ornamental lawn & pond */}
        <rect x="152" y="182" width="136" height="82" rx="14" fill="#10363f" opacity="0.85" />
        <rect x="304" y="196" width="48" height="62" rx="10" fill="#0f2f4d" stroke="#1e4d70" strokeWidth="1.2" />

        {/* Surrounding city blocks */}
        <g fill="#10192f" stroke="#1c2a4d" strokeWidth="1">
          <rect x="16" y="72" width="54" height="92" rx="6" />
          <rect x="16" y="184" width="54" height="106" rx="6" />
          <rect x="16" y="310" width="54" height="72" rx="6" />
          <rect x="108" y="396" width="110" height="32" rx="6" />
          <rect x="242" y="396" width="130" height="32" rx="6" />
          <rect x="428" y="352" width="128" height="44" rx="6" />
          <rect x="674" y="114" width="50" height="114" rx="6" />
        </g>

        {/* Roads */}
        <g stroke="#1b2a4d" strokeLinecap="round" fill="none">
          <path d="M84 20 L86 420" strokeWidth="8" />
          <path d="M62 388 L400 388 L664 342" strokeWidth="7" />
          <path d="M84 40 L668 48" strokeWidth="7" />
          <path d="M392 42 L396 388" strokeWidth="5" />
          <path d="M224 46 L226 388" strokeWidth="4" strokeDasharray="4 6" opacity="0.7" />
        </g>

        {/* Stylized top-down Napier roof silhouette */}
        <g transform="translate(226, 334)">
          <rect x="-36" y="-14" width="72" height="28" rx="4" fill="#e8dac2" opacity="0.92" />
          <rect x="-34" y="-12" width="22" height="24" rx="2" fill="#aa3a2c" />
          <rect x="12" y="-12" width="22" height="24" rx="2" fill="#aa3a2c" />
          <rect x="-15" y="-16" width="30" height="32" rx="3" fill="#c44b3b" />
          <rect x="-7" y="-8" width="14" height="16" rx="2" fill="#df5c45" />
        </g>

        {/* Simplified Gallery and Palace roof footprints */}
        <rect x="202" y="112" width="40" height="20" rx="3" fill="#9c3f31" opacity="0.9" />
        <rect x="503" y="174" width="50" height="24" rx="3" fill="#8e3127" opacity="0.9" />

        {/* Cyan walking loop */}
        <path
          d="M 226 334 C 214 260, 214 190, 222 122 C 312 114, 426 138, 528 186 C 492 262, 378 318, 226 334 Z"
          fill="none"
          stroke="#22d3ee"
          strokeWidth="10"
          opacity="0.22"
          filter="url(#riq-cyan-blur)"
        />
        <path
          d="M 226 334 C 214 260, 214 190, 222 122 C 312 114, 426 138, 528 186 C 492 262, 378 318, 226 334 Z"
          fill="none"
          stroke="#69def5"
          strokeWidth="3"
          strokeDasharray="8 6"
          strokeLinecap="round"
        />

        {/* Illustrative walk label */}
        <g transform="translate(366, 272)">
          <rect x="-58" y="-13" width="116" height="24" rx="12" fill="#0b1529" fillOpacity="0.9" stroke="#22d3ee" strokeOpacity="0.5" />
          <text x="0" y="3" textAnchor="middle" fill="#69def5" fontSize="11" fontWeight="700">
            Illustrative walk
          </text>
        </g>

        {/* Crowd silhouettes + interactive stop nodes */}
        {places.map((place) => {
          const pos = SVG_COORDS[place.id]
          if (!pos) return null
          const color = LEVEL_COLORS[place.level]
          const count = crowdCountForLevel(place.level)
          const selected = place.id === selectedId

          return (
            <g key={place.id}>
              {SVG_SILHOUETTES.slice(0, count).map(([dx, dy], idx) => (
                <g key={idx} transform={`translate(${pos.x + dx}, ${pos.y + dy})`} aria-hidden="true">
                  <circle cx="0" cy="-4.5" r="2.1" fill={color} />
                  <path d="M -3 3 C -3 -1, 3 -1, 3 3 Z" fill={color} />
                </g>
              ))}

              <g
                transform={`translate(${pos.x}, ${pos.y})`}
                className="riq-svg-pin"
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`${place.name}, ${place.level} crowd, ${place.occupancy} of ${place.capacity}, ${place.waitMin} min wait`}
                onClick={() => onSelect(place.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(place.id)
                  }
                }}
              >
                <circle r={selected ? 22 : 17} fill={color} opacity={selected ? 0.24 : 0.12} />
                <circle r="10" fill="#091022" stroke={color} strokeWidth={selected ? 3 : 2} />
                <circle r="4" fill={color} />
                <g transform={`translate(0, ${pos.badgeDy})`}>
                  <rect
                    x="-76"
                    y="-14"
                    width="152"
                    height="26"
                    rx="13"
                    fill="#0d172c"
                    fillOpacity="0.94"
                    stroke={selected ? '#8268ff' : color}
                    strokeWidth={selected ? 2 : 1.2}
                  />
                  <text x="0" y="3" textAnchor="middle" fill="#f5f8ff" fontSize="10.5" fontWeight="700">
                    {pos.shortName} · {place.occupancy}
                  </text>
                </g>
              </g>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
