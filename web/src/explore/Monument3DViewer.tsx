import type { Level } from '../contracts'
import { isSite } from './miniature'
import { displayModel } from './miniatureRenderer'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Box, Building2, Pause, Play, RotateCcw } from 'lucide-react'
import type { Monument3DKind } from './trivandrumSpots'
import { AMENITY_META, getIndoorPlan, type AmenityKind } from './indoorLayout'

interface Monument3DViewerProps {
  level?: Level
  spotId?: string
  kind: Monument3DKind
  title: string
  subtitle: string
  initialTab?: '3d' | 'inside'
  onClose?: () => void
  onBackToMap?: () => void
}

type Vec3 = [number, number, number]

interface Face {
  verts: Vec3[]
  color: string
  emissive?: boolean
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const n = parseInt(clean, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function shadeColor(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex)
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`
}

function addBox(
  faces: Face[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  wallColor: string,
  topColor = wallColor,
) {
  const x0 = cx - w / 2
  const x1 = cx + w / 2
  const y0 = cy
  const y1 = cy + h
  const z0 = cz - d / 2
  const z1 = cz + d / 2

  // Front, Back, Left, Right, Top, Bottom
  faces.push({
    verts: [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    color: wallColor,
  })
  faces.push({
    verts: [
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
    ],
    color: wallColor,
  })
  faces.push({
    verts: [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    color: wallColor,
  })
  faces.push({
    verts: [
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
    ],
    color: wallColor,
  })
  faces.push({
    verts: [
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
    ],
    color: topColor,
  })
}

function addPitchedRoof(
  faces: Face[],
  cx: number,
  yBase: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  roofColor: string,
  gableColor: string,
  ridgeAlongX = true,
) {
  const x0 = cx - w / 2
  const x1 = cx + w / 2
  const z0 = cz - d / 2
  const z1 = cz + d / 2
  const yTop = yBase + h

  if (ridgeAlongX) {
    const ridgeInset = Math.min(w * 0.16, 0.28)
    const rx0 = x0 + ridgeInset
    const rx1 = x1 - ridgeInset
    // Sloped front & back
    faces.push({
      verts: [
        [x0, yBase, z1],
        [x1, yBase, z1],
        [rx1, yTop, cz],
        [rx0, yTop, cz],
      ],
      color: roofColor,
    })
    faces.push({
      verts: [
        [x1, yBase, z0],
        [x0, yBase, z0],
        [rx0, yTop, cz],
        [rx1, yTop, cz],
      ],
      color: roofColor,
    })
    // Hip sides
    faces.push({
      verts: [
        [x0, yBase, z0],
        [x0, yBase, z1],
        [rx0, yTop, cz],
      ],
      color: gableColor,
    })
    faces.push({
      verts: [
        [x1, yBase, z1],
        [x1, yBase, z0],
        [rx1, yTop, cz],
      ],
      color: gableColor,
    })
  } else {
    const ridgeInset = Math.min(d * 0.16, 0.28)
    const rz0 = z0 + ridgeInset
    const rz1 = z1 - ridgeInset
    faces.push({
      verts: [
        [x0, yBase, z0],
        [x0, yBase, z1],
        [cx, yTop, rz1],
        [cx, yTop, rz0],
      ],
      color: roofColor,
    })
    faces.push({
      verts: [
        [x1, yBase, z1],
        [x1, yBase, z0],
        [cx, yTop, rz0],
        [cx, yTop, rz1],
      ],
      color: roofColor,
    })
    faces.push({
      verts: [
        [x0, yBase, z1],
        [x1, yBase, z1],
        [cx, yTop, rz1],
      ],
      color: gableColor,
    })
    faces.push({
      verts: [
        [x1, yBase, z0],
        [x0, yBase, z0],
        [cx, yTop, rz0],
      ],
      color: gableColor,
    })
  }
}

function addPrismRing(
  faces: Face[],
  cx: number,
  y0: number,
  cz: number,
  rBottom: number,
  rTop: number,
  h: number,
  sides: number,
  sideColor: string,
  capColor = sideColor,
  emissive = false,
) {
  const y1 = y0 + h
  const topRing: Vec3[] = []
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2
    const a1 = ((i + 1) / sides) * Math.PI * 2
    const b0: Vec3 = [cx + Math.cos(a0) * rBottom, y0, cz + Math.sin(a0) * rBottom]
    const b1: Vec3 = [cx + Math.cos(a1) * rBottom, y0, cz + Math.sin(a1) * rBottom]
    const t1: Vec3 = [cx + Math.cos(a1) * rTop, y1, cz + Math.sin(a1) * rTop]
    const t0: Vec3 = [cx + Math.cos(a0) * rTop, y1, cz + Math.sin(a0) * rTop]
    faces.push({ verts: [b0, b1, t1, t0], color: sideColor, emissive })
    topRing.push(t0)
  }
  if (rTop > 0.02) {
    faces.push({ verts: topRing.reverse(), color: capColor, emissive })
  }
}

function buildMonumentMesh(kind: Monument3DKind): Face[] {
  const faces: Face[] = []
  // Ground courtyard base slab
  addBox(faces, 0, -0.18, 0, 4.6, 0.16, 3.0, '#13273d', '#0f2d38')

  if (kind === 'napier') {
    // Sandstone plinth
    addBox(faces, 0, 0, 0, 4.0, 0.22, 1.9, '#6d5c4e', '#847261')
    // West & East Gallery Wings
    addBox(faces, -1.25, 0.22, 0, 1.15, 0.85, 1.2, '#eadcc3')
    addPitchedRoof(faces, -1.25, 1.07, 0, 1.32, 0.56, 1.38, '#b54535', '#9a3225', true)
    addBox(faces, 1.25, 0.22, 0, 1.15, 0.85, 1.2, '#eadcc3')
    addPitchedRoof(faces, 1.25, 1.07, 0, 1.32, 0.56, 1.38, '#b54535', '#9a3225', true)
    // Central Grand Hall + red terracotta frieze band
    addBox(faces, 0, 0.22, 0, 1.5, 1.15, 1.5, '#f5ead6')
    addBox(faces, 0, 0.86, 0, 1.55, 0.13, 1.55, '#992d22')
    addPitchedRoof(faces, 0, 1.37, 0, 1.72, 0.65, 1.7, '#c44b3b', '#9e3528', true)
    // Front projecting porch gable
    addBox(faces, 0, 0.22, 0.82, 0.72, 0.92, 0.34, '#f5ead6')
    addPitchedRoof(faces, 0, 1.14, 0.84, 0.84, 0.44, 0.44, '#df5c45', '#b54535', false)
    // Central Lantern Cupola + Spire
    addBox(faces, 0, 1.75, 0, 0.58, 0.52, 0.58, '#f0e2c8')
    addPitchedRoof(faces, 0, 2.27, 0, 0.72, 0.55, 0.72, '#df5c45', '#b54535', true)
    addBox(faces, 0, 2.8, 0, 0.08, 0.32, 0.08, '#fbbf24', '#fde047')
    // Warm entrance glow
    addBox(faces, 0, 0.25, 0.98, 0.28, 0.48, 0.04, '#fbbf24', '#fbbf24')
    return faces
  }

  if (kind === 'gallery') {
    addBox(faces, 0, 0, 0, 3.4, 0.18, 1.8, '#53626b', '#1b3f44')
    addBox(faces, 0, 0.18, 0, 2.8, 0.86, 1.35, '#efe4cd')
    addPitchedRoof(faces, 0, 1.04, 0, 3.1, 0.68, 1.6, '#9c3f31', '#7c2b1f', true)
    // Front gallery portico
    addBox(faces, 0, 0.18, 0.72, 1.05, 0.95, 0.35, '#f6ebd5')
    addPitchedRoof(faces, 0, 1.13, 0.74, 1.2, 0.45, 0.45, '#bd4e3c', '#9c3f31', false)
    return faces
  }

  if (kind === 'palace') {
    addBox(faces, 0, 0, 0, 3.8, 0.16, 2.0, '#5a4e46', '#1c443c')
    addBox(faces, 0, 0.16, 0, 3.2, 0.94, 1.28, '#ad4236')
    addBox(faces, 0, 0.62, 0, 3.24, 0.08, 1.32, '#f5e9d3')
    addPitchedRoof(faces, 0, 1.1, 0, 3.45, 0.58, 1.5, '#7b2c22', '#5f1e16', true)
    addBox(faces, 0, 0.16, 0.7, 0.96, 1.05, 0.36, '#c25243')
    addPitchedRoof(faces, 0, 1.21, 0.72, 1.12, 0.44, 0.42, '#e2d5bf', '#991b1b', false)
    return faces
  }

  if (kind === 'gopuram') {
    // 7-tier Dravidian temple gopuram pyramid
    addBox(faces, 0, 0, 0, 3.2, 0.25, 2.2, '#786246', '#947c5b')
    const tiers = 6
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers
      const w = 2.4 - t * 1.45
      const d = 1.45 - t * 0.85
      const y = 0.25 + i * 0.38
      const col = i % 2 === 0 ? '#c99b4f' : '#dcae52'
      addBox(faces, 0, y, 0, w, 0.38, d, col, '#e7c565')
    }
    // Sala barrel top + golden kalasams
    addPitchedRoof(faces, 0, 0.25 + tiers * 0.38, 0, 1.0, 0.42, 0.65, '#facc15', '#eab308', true)
    for (const kx of [-0.28, 0, 0.28]) {
      addBox(faces, kx, 2.94, 0, 0.07, 0.24, 0.07, '#fde047', '#fef08a')
    }
    return faces
  }

  if (kind === 'lighthouse') {
    // Headland rock plinth + banded lighthouse tower + glowing beacon
    addPrismRing(faces, 0, 0, 0, 1.4, 1.15, 0.32, 8, '#334155', '#475569')
    addPrismRing(faces, 0, 0.32, 0, 0.66, 0.56, 0.72, 10, '#dc2626', '#dc2626')
    addPrismRing(faces, 0, 1.04, 0, 0.56, 0.48, 0.72, 10, '#f8fafc', '#f8fafc')
    addPrismRing(faces, 0, 1.76, 0, 0.48, 0.4, 0.72, 10, '#dc2626', '#dc2626')
    addPrismRing(faces, 0, 2.48, 0, 0.52, 0.52, 0.14, 10, '#1e293b', '#475569')
    addPrismRing(faces, 0, 2.62, 0, 0.32, 0.28, 0.36, 10, '#fde047', '#fef08a', true)
    addPrismRing(faces, 0, 2.98, 0, 0.34, 0.02, 0.26, 10, '#dc2626', '#dc2626')
    return faces
  }

  if (kind === 'dome') {
    addPrismRing(faces, 0, 0, 0, 1.55, 1.45, 0.68, 12, '#cbd5e1', '#e2e8f0')
    addPrismRing(faces, 0, 0.68, 0, 1.15, 0.96, 0.42, 12, '#e2e8f0', '#f1f5f9')
    addPrismRing(faces, 0, 1.1, 0, 0.96, 0.62, 0.38, 12, '#05675c', '#38bdf8')
    addPrismRing(faces, 0, 1.48, 0, 0.62, 0.14, 0.32, 12, '#93c5fd', '#bfdbfe')
    return faces
  }

  if (kind === 'secretariat') {
    addBox(faces, 0, 0, 0, 3.8, 0.16, 1.7, '#64748b', '#94a3b8')
    addBox(faces, 0, 0.16, 0, 3.4, 0.95, 1.15, '#ede9df', '#f5f2eb')
    addPitchedRoof(faces, -1.0, 1.11, 0, 1.2, 0.35, 1.25, '#a84434', '#7c2d1f', true)
    addPitchedRoof(faces, 1.0, 1.11, 0, 1.2, 0.35, 1.25, '#a84434', '#7c2d1f', true)
    addBox(faces, 0, 1.11, 0, 0.72, 1.05, 0.72, '#f5f2eb')
    addPitchedRoof(faces, 0, 2.16, 0, 0.84, 0.55, 0.84, '#b44a3a', '#8b291e', true)
    return faces
  }

  if (kind === 'cathedral') {
    addBox(faces, 0, 0, 0, 2.6, 0.96, 1.6, '#ece5d9')
    addPitchedRoof(faces, 0, 0.96, 0, 2.7, 0.45, 1.7, '#7c2d12', '#d6cfc2', true)
    for (const sz of [-0.48, 0.48]) {
      addBox(faces, -1.05, 0.96, sz, 0.42, 0.85, 0.42, '#f8fafc')
      addPrismRing(faces, -1.05, 1.81, sz, 0.24, 0.02, 0.78, 4, '#f1f5f9', '#f8fafc')
    }
    return faces
  }

  // Default Kerala pavilion (parks, beaches, museums)
  addBox(faces, 0, 0, 0, 2.8, 0.18, 1.8, '#0f3640', '#134e4a')
  addBox(faces, 0, 0.18, 0, 2.0, 0.78, 1.25, '#eadbc2')
  addPitchedRoof(faces, 0, 0.96, 0, 2.35, 0.62, 1.5, '#b54535', '#8b291e', true)
  return faces
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

export function Monument3DViewer({
  level = 'Moderate',
  kind,
  spotId = kind,
  title,
  subtitle,
  initialTab = '3d',
  onClose,
  onBackToMap,
}: Monument3DViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [tab, setTab] = useState<'3d' | 'inside'>(initialTab)
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])
  const [filter, setFilter] = useState<'all' | 'toilet' | 'wastebin' | 'water' | 'gates'>('all')
  const [selectedAmenityId, setSelectedAmenityId] = useState<string>('')
  const [autoSpin, setAutoSpin] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [wireframe, setWireframe] = useState(false)
  const pose = useRef({ yaw: 0.34, pitch: 0.48, zoom: 1, moving: autoSpin, lines: false, dragging: false })
  const detailed = isSite(spotId)
  useEffect(() => {
    pose.current.moving = autoSpin
    pose.current.lines = wireframe
  }, [autoSpin, wireframe])
  useEffect(() => {
    if (tab === '3d' && canvasRef.current && isSite(spotId))
      return displayModel(canvasRef.current, spotId, level, pose.current)
  }, [spotId, level, tab])
  const yawRef = useRef(0.62)
  const pitchRef = useRef(0.42)
  const zoomRef = useRef(1.0)
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 })

  const plan = getIndoorPlan(spotId, title)
  const visibleAmenities = plan.amenities.filter((a) => {
    if (filter === 'all') return true
    if (filter === 'gates')
      return a.kind === 'entry' || a.kind === 'exit' || a.kind === 'ramp' || a.kind === 'firstaid'
    return a.kind === filter
  })
  const activeAmenity =
    visibleAmenities.find((a) => a.id === selectedAmenityId) ?? visibleAmenities[0] ?? plan.amenities[0]

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab, spotId])

  useEffect(() => {
    if (tab !== '3d') return
    const canvas = canvasRef.current
    if (!canvas || (detailed && canvas.getContext('webgl2'))) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const mesh = buildMonumentMesh(kind)
    const sun = normalize([0.55, 0.85, 0.45])
    let rafId = 0

    const renderFrame = () => {
      if (autoSpin && !dragRef.current.active) {
        yawRef.current += 0.0085
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cssW = canvas.clientWidth || 340
      const cssH = canvas.clientHeight || 220
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr)
        canvas.height = Math.round(cssH * dpr)
      }

      ctx.save()
      ctx.scale(dpr, dpr)

      // Midnight sky backdrop
      const bgGrad = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.45,
        10,
        cssW * 0.5,
        cssH * 0.5,
        cssW * 0.72,
      )
      bgGrad.addColorStop(0, '#f5f8f4')
      bgGrad.addColorStop(1, '#c7dfd9')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, cssW, cssH)

      const cy = Math.cos(yawRef.current)
      const sy = Math.sin(yawRef.current)
      const cp = Math.cos(pitchRef.current)
      const sp = Math.sin(pitchRef.current)
      const scale = Math.min(cssW, cssH) * 0.18 * zoomRef.current

      const project = (v: Vec3): Vec3 => {
        const [vx, vyRaw, vz] = v
        const vy = vyRaw - 0.85
        const rx = vx * cy - vz * sy
        const rz0 = vx * sy + vz * cy
        const ry = vy * cp - rz0 * sp
        const rz = vy * sp + rz0 * cp
        const persp = 9 / (9 - rz * 0.65)
        return [cssW / 2 + rx * scale * persp, cssH * 0.55 - ry * scale * persp, rz]
      }

      const projected: Array<{ pts: Vec3[]; depth: number; fill: string; stroke: string }> = []

      for (const f of mesh) {
        const worldRotated: Vec3[] = f.verts.map(([vx, vy, vz]) => {
          const rx = vx * cy - vz * sy
          const rz0 = vx * sy + vz * cy
          const ry = (vy - 0.85) * cp - rz0 * sp
          const rz = (vy - 0.85) * sp + rz0 * cp
          return [rx, ry, rz]
        })

        // Lighting
        const n = normalize(cross(sub(f.verts[1], f.verts[0]), sub(f.verts[2], f.verts[0])))
        const diff = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2])
        const light = f.emissive ? 1.0 : 0.42 + diff * 0.62

        const pts = f.verts.map(project)
        const depth = worldRotated.reduce((acc, p) => acc + p[2], 0) / worldRotated.length
        const fill = shadeColor(f.color, light)
        projected.push({
          pts,
          depth,
          fill,
          stroke: wireframe ? '#05675c' : shadeColor(f.color, light * 0.78),
        })
      }

      projected.sort((a, b) => a.depth - b.depth)

      for (const poly of projected) {
        ctx.beginPath()
        ctx.moveTo(poly.pts[0][0], poly.pts[0][1])
        for (let i = 1; i < poly.pts.length; i++) {
          ctx.lineTo(poly.pts[i][0], poly.pts[i][1])
        }
        ctx.closePath()
        if (wireframe) {
          ctx.fillStyle = 'rgba(226, 242, 238, 0.55)'
          ctx.fill()
          ctx.strokeStyle = '#05675c'
          ctx.lineWidth = 1.1
          ctx.stroke()
        } else {
          ctx.fillStyle = poly.fill
          ctx.fill()
          ctx.strokeStyle = poly.stroke
          ctx.lineWidth = 0.7
          ctx.stroke()
        }
      }

      ctx.restore()
      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => cancelAnimationFrame(rafId)
  }, [kind, autoSpin, wireframe, tab, detailed])

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      className="riq-3d-modal"
      aria-label={`Interactive 3D and indoor view of ${title}`}
    >
      <div className="riq-3d-header">
        <div>
          <div className="riq-3d-eyebrow">
            {tab === '3d' ? 'Illustrated 3D model · Drag to orbit' : plan.levelLabel}
          </div>
          <h3 className="riq-3d-title">{title}</h3>
          <div className="riq-3d-sub">{subtitle}</div>
        </div>
        {onClose && (
          <button type="button" className="riq-ctrl-btn" aria-label="Close building viewer" onClick={onClose}>
            ✕
          </button>
        )}
      </div>

      <div className="riq-3d-tabs" role="tablist" aria-label="Building view mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === '3d'}
          className={`riq-stop-tab ${tab === '3d' ? 'riq-stop-tab--active' : ''}`}
          onClick={() => setTab('3d')}
        >
          <Box size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
          Exterior 3D
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'inside'}
          className={`riq-stop-tab ${tab === 'inside' ? 'riq-stop-tab--active' : ''}`}
          onClick={() => setTab('inside')}
        >
          <Building2 size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
          Inside Building
        </button>
      </div>

      {tab === '3d' ? (
        <>
          <canvas
            ref={canvasRef}
            className="riq-3d-canvas"
            onPointerDown={(e) => {
              pose.current.dragging = true
              dragRef.current = { active: true, x: e.clientX, y: e.clientY }
              ;(e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return
              const dx = e.clientX - dragRef.current.x
              const dy = e.clientY - dragRef.current.y
              dragRef.current.x = e.clientX
              dragRef.current.y = e.clientY
              pose.current.yaw += dx * 0.012
              pose.current.pitch = Math.max(0.08, Math.min(1.25, pose.current.pitch + dy * 0.009))
              yawRef.current += dx * 0.012
              pitchRef.current = Math.max(0.08, Math.min(1.15, pitchRef.current + dy * 0.009))
            }}
            onPointerUp={() => {
              pose.current.dragging = false
              dragRef.current.active = false
            }}
            onPointerCancel={() => {
              pose.current.dragging = false
              dragRef.current.active = false
            }}
            onWheel={(e) => {
              e.preventDefault()
              pose.current.zoom = Math.max(0.7, Math.min(2, pose.current.zoom - e.deltaY * 0.001))
              zoomRef.current = Math.max(0.65, Math.min(1.65, zoomRef.current - e.deltaY * 0.001))
            }}
          />

          <div className="riq-3d-controls">
            <button type="button" className="riq-chip" onClick={() => setAutoSpin((s) => !s)}>
              {autoSpin ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              {autoSpin ? 'Pause motion' : 'Auto orbit'}
            </button>
            <button
              type="button"
              className={`riq-chip ${wireframe ? 'riq-chip--cyan' : ''}`}
              onClick={() => setWireframe((w) => !w)}
            >
              <Box size={13} aria-hidden="true" />
              {wireframe ? 'Solid View' : 'Wireframe'}
            </button>
            <button
              type="button"
              className="riq-chip"
              onClick={() => {
                Object.assign(pose.current, { yaw: 0.34, pitch: 0.48, zoom: 1 })
                yawRef.current = 0.62
                pitchRef.current = 0.42
                zoomRef.current = 1.0
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </button>
          </div>
        </>
      ) : (
        <div className="riq-indoor-wrap">
          <div className="riq-cat-strip" role="group" aria-label="Inside facility filters">
            {(
              [
                ['all', 'All'],
                ['toilet', 'Toilets'],
                ['wastebin', 'Wastebins'],
                ['water', 'Water'],
                ['gates', 'Gates & Access'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`riq-cat-pill ${filter === key ? 'riq-cat-pill--active' : ''}`}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <small>Illustrative facilities · Confirm locations with venue staff.</small>
          <svg
            viewBox="0 0 320 210"
            className="riq-indoor-svg"
            role="group"
            aria-label={`Inside floorplan of ${title}`}
          >
            <rect
              x="6"
              y="10"
              width="308"
              height="192"
              rx="12"
              fill="#f4f7f6"
              stroke="#d2dfdc"
              strokeWidth="1.5"
            />
            <defs>
              <pattern id="floor-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M0 10V0H10" stroke="#d7e6dc" strokeWidth=".6" fill="none" />
              </pattern>
            </defs>
            <rect x="7" y="11" width="306" height="190" rx="12" fill="url(#floor-grid)" />
            {spotId === 'napier' && (
              <>
                <path
                  d="M60 91H260V129H60Z M145 35H175V65H145Z M145 153H175V178H145Z"
                  fill="#efe1c5"
                  stroke="#bea981"
                />
                {[40, 44, 48, 52].map((y) => (
                  <path key={y} d={'M145 ' + y + 'h30'} stroke="#b09773" />
                ))}
                <g fontSize="8" fill="#36504b" textAnchor="middle" fontWeight="700">
                  <text x="59" y="33">
                    North ↑
                  </text>
                  <text x="254" y="32">
                    Main steps
                  </text>
                  <text x="100" y="87">
                    Corridor
                  </text>
                  <text x="220" y="87">
                    Corridor
                  </text>
                </g>
              </>
            )}
            {plan.rooms.map((r, index) => (
              <g key={r.label} aria-label={r.label}>
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  rx="2"
                  fill={['#d7eae3', '#fae6c7', '#dce5f3', '#e5ebd3'][index % 4]}
                  stroke="#52746b"
                  strokeWidth="1.1"
                />
                {r.h > 52 &&
                  [r.x + 6, r.x + r.w - 9].map((x) => (
                    <g key={x} fill="#45685f" opacity=".45">
                      {[0.16, 0.38, 0.6, 0.82].map((f) => (
                        <rect key={f} x={x} y={r.y + r.h * f - 4} width="3" height="8" rx="1" />
                      ))}
                    </g>
                  ))}
                {spotId === 'napier' && (
                  <text x={r.x + r.w / 2} y={r.y + r.h - 8} textAnchor="middle" fontSize="7" fill="#5d716a">
                    {index === 1 ? '70 × 40 ft' : '50 × 30 ft'}
                  </text>
                )}
                <text
                  x={r.x + r.w / 2}
                  y={r.y + r.h / 2}
                  textAnchor="middle"
                  fill="#305651"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  {r.h > 45 &&
                    r.label.split(' ').map((word, i, words) => (
                      <tspan key={i} x={r.x + r.w / 2} dy={i === 0 ? -(words.length - 1) * 5 : 10}>
                        {word}
                      </tspan>
                    ))}
                </text>
              </g>
            ))}
            {spotId === 'napier' && (
              <path
                d="M73 102h4v16h-4z M123 102h4v16h-4z M193 102h4v16h-4z M243 102h4v16h-4z M151 55h18v4h-18z"
                fill="#efe1c5"
              />
            )}
            {visibleAmenities.map((item) => {
              const meta = AMENITY_META[item.kind as AmenityKind]
              const selected = activeAmenity?.id === item.id
              return (
                <g
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedAmenityId(item.id)
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedAmenityId(item.id)}
                  aria-label={`${item.label} (${item.zone})`}
                >
                  {selected && (
                    <circle
                      cx={item.x}
                      cy={item.y}
                      r="15"
                      fill="none"
                      stroke="#087367"
                      strokeWidth="2.2"
                      opacity="0.7"
                    />
                  )}
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r="10.5"
                    fill={meta.color}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  <text
                    x={item.x}
                    y={item.y + 3}
                    textAnchor="middle"
                    fill="#06101e"
                    fontSize="6.6"
                    fontWeight="800"
                  >
                    {item.short}
                  </text>
                </g>
              )
            })}
          </svg>

          {spotId === 'napier' && (
            <small>
              <a href="https://www.napiermuseum.org/explore" target="_blank" rel="noreferrer">
                Museum architecture
              </a>{' '}
              · Two 45 × 20 ft corridors · Diagram not to scale
            </small>
          )}
          {spotId === 'gallery' && (
            <small>
              <a
                href="https://www.museumandzoo.kerala.gov.in/eng/index.php/institution/thiruvananthapuram/sree-chithra-art-gallery"
                target="_blank"
                rel="noreferrer"
              >
                Gallery collections
              </a>{' '}
              · Room assignments are illustrative
            </small>
          )}
          {activeAmenity && (
            <div className="riq-indoor-detail">
              <div className="row apart">
                <b>{activeAmenity.label}</b>
                <span className="riq-quieter-tag">{activeAmenity.zone}</span>
              </div>
              <small>{activeAmenity.note} · Schematic facility layout (verify signage on site)</small>
            </div>
          )}
        </div>
      )}
      {(onBackToMap || onClose) && (
        <div className="riq-3d-footer">
          <button type="button" className="btn primary riq-back-to-map" onClick={onBackToMap ?? onClose}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to map
          </button>
        </div>
      )}
    </dialog>
  )
}
