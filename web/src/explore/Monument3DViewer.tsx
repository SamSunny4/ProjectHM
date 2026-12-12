import { useEffect, useRef, useState } from 'react'
import { Box, Pause, Play, RotateCcw } from 'lucide-react'
import type { Monument3DKind } from './trivandrumSpots'

interface Monument3DViewerProps {
  kind: Monument3DKind
  title: string
  subtitle: string
  onClose?: () => void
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
  faces.push({ verts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color: wallColor })
  faces.push({ verts: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], color: wallColor })
  faces.push({ verts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], color: wallColor })
  faces.push({ verts: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], color: wallColor })
  faces.push({ verts: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], color: topColor })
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
    faces.push({ verts: [[x0, yBase, z1], [x1, yBase, z1], [rx1, yTop, cz], [rx0, yTop, cz]], color: roofColor })
    faces.push({ verts: [[x1, yBase, z0], [x0, yBase, z0], [rx0, yTop, cz], [rx1, yTop, cz]], color: roofColor })
    // Hip sides
    faces.push({ verts: [[x0, yBase, z0], [x0, yBase, z1], [rx0, yTop, cz]], color: gableColor })
    faces.push({ verts: [[x1, yBase, z1], [x1, yBase, z0], [rx1, yTop, cz]], color: gableColor })
  } else {
    const ridgeInset = Math.min(d * 0.16, 0.28)
    const rz0 = z0 + ridgeInset
    const rz1 = z1 - ridgeInset
    faces.push({ verts: [[x0, yBase, z0], [x0, yBase, z1], [cx, yTop, rz1], [cx, yTop, rz0]], color: roofColor })
    faces.push({ verts: [[x1, yBase, z1], [x1, yBase, z0], [cx, yTop, rz0], [cx, yTop, rz1]], color: roofColor })
    faces.push({ verts: [[x0, yBase, z1], [x1, yBase, z1], [cx, yTop, rz1]], color: gableColor })
    faces.push({ verts: [[x1, yBase, z0], [x0, yBase, z0], [cx, yTop, rz0]], color: gableColor })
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
    addPrismRing(faces, 0, 1.76, 0, 0.48, 0.40, 0.72, 10, '#dc2626', '#dc2626')
    addPrismRing(faces, 0, 2.48, 0, 0.52, 0.52, 0.14, 10, '#1e293b', '#475569')
    addPrismRing(faces, 0, 2.62, 0, 0.32, 0.28, 0.36, 10, '#fde047', '#fef08a', true)
    addPrismRing(faces, 0, 2.98, 0, 0.34, 0.02, 0.26, 10, '#dc2626', '#dc2626')
    return faces
  }

  if (kind === 'dome') {
    addPrismRing(faces, 0, 0, 0, 1.55, 1.45, 0.68, 12, '#cbd5e1', '#e2e8f0')
    addPrismRing(faces, 0, 0.68, 0, 1.15, 0.96, 0.42, 12, '#e2e8f0', '#f1f5f9')
    addPrismRing(faces, 0, 1.10, 0, 0.96, 0.62, 0.38, 12, '#69def5', '#38bdf8')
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

export function Monument3DViewer({ kind, title, subtitle, onClose }: Monument3DViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [autoSpin, setAutoSpin] = useState(true)
  const [wireframe, setWireframe] = useState(false)
  const yawRef = useRef(0.62)
  const pitchRef = useRef(0.42)
  const zoomRef = useRef(1.0)
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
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
      const bgGrad = ctx.createRadialGradient(cssW * 0.5, cssH * 0.45, 10, cssW * 0.5, cssH * 0.5, cssW * 0.72)
      bgGrad.addColorStop(0, '#17284f')
      bgGrad.addColorStop(1, '#070c1b')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, cssW, cssH)

      const cy = Math.cos(yawRef.current)
      const sy = Math.sin(yawRef.current)
      const cp = Math.cos(pitchRef.current)
      const sp = Math.sin(pitchRef.current)
      const scale = Math.min(cssW, cssH) * 0.21 * zoomRef.current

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
        projected.push({ pts, depth, fill, stroke: wireframe ? '#69def5' : shadeColor(f.color, light * 0.78) })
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
          ctx.fillStyle = 'rgba(15, 31, 61, 0.35)'
          ctx.fill()
          ctx.strokeStyle = '#69def5'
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
  }, [kind, autoSpin, wireframe])

  return (
    <div className="riq-3d-modal" role="dialog" aria-label={`Interactive 3D architectural model of ${title}`}>
      <div className="riq-3d-header">
        <div>
          <div className="riq-3d-eyebrow">Interactive 3D Architectural Model · Drag to Orbit</div>
          <h3 className="riq-3d-title">{title}</h3>
          <div className="riq-3d-sub">{subtitle}</div>
        </div>
        {onClose && (
          <button type="button" className="riq-ctrl-btn" aria-label="Close 3D model" onClick={onClose}>
            ✕
          </button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        className="riq-3d-canvas"
        onPointerDown={(e) => {
          dragRef.current = { active: true, x: e.clientX, y: e.clientY }
          ;(e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return
          const dx = e.clientX - dragRef.current.x
          const dy = e.clientY - dragRef.current.y
          dragRef.current.x = e.clientX
          dragRef.current.y = e.clientY
          yawRef.current += dx * 0.012
          pitchRef.current = Math.max(0.08, Math.min(1.15, pitchRef.current + dy * 0.009))
        }}
        onPointerUp={() => {
          dragRef.current.active = false
        }}
        onPointerCancel={() => {
          dragRef.current.active = false
        }}
        onWheel={(e) => {
          e.preventDefault()
          zoomRef.current = Math.max(0.65, Math.min(1.65, zoomRef.current - e.deltaY * 0.001))
        }}
      />

      <div className="riq-3d-controls">
        <button
          type="button"
          className="riq-chip"
          onClick={() => setAutoSpin((s) => !s)}
        >
          {autoSpin ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
          {autoSpin ? 'Pause Spin' : 'Auto Orbit'}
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
            yawRef.current = 0.62
            pitchRef.current = 0.42
            zoomRef.current = 1.0
          }}
        >
          <RotateCcw size={13} aria-hidden="true" />
          Reset
        </button>
      </div>
    </div>
  )
}
