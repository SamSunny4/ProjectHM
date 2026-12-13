export interface HumanBuilder {
  setSwing: (value: number) => void
  box: (x: number, y: number, z: number, w: number, d: number, h: number, color: number) => void
  round: (
    x: number,
    y: number,
    z: number,
    r: number,
    top: number,
    h: number,
    color: number,
    n?: number,
    ratio?: number,
  ) => void
}

const HUMAN_PALETTE = [0xf5a331, 0x158e8a, 0xcc3e42, 0x4576a5, 0xf2dc69, 0x934e79] as const
const HUMAN_SKIN = [0xbe7846, 0xffbb83, 0x945133] as const

/** Emits an articulated miniature human figure facing +x with paired arms, legs, and optional dress or backpack. */
export function emitHuman(
  b: HumanBuilder,
  x: number,
  y: number,
  index: number,
  k: number,
  shadowColor = 0xba9774,
  zOffset = 0,
) {
  const skin = HUMAN_SKIN[index % 3]
  const z0 = 0.33 + zOffset
  b.setSwing(0)
  b.round(x + 0.11 * k, y, 0.31 + zOffset, 0, 0.47 * k, 0, shadowColor, 8, 0.56)
  for (const s of [-1, 1]) {
    b.setSwing(s * k)
    b.box(x, y + s * 0.112 * k, z0, 0.18 * k, 0.165 * k, 0.8 * k, 0x263b50)
    b.box(x + 0.04 * k, y + s * 0.112 * k, z0, 0.27 * k, 0.18 * k, 0.12 * k, 0x343136)
    b.setSwing(-s * k * 1.29)
    b.round(x, y + s * 0.253 * k, z0 + 0.72 * k, 0.068 * k, 0.087 * k, 0.56 * k, skin, 6)
  }
  b.setSwing(0)
  b.round(x, y, z0 + 0.7 * k, 0.215 * k, 0.274 * k, 0.66 * k, HUMAN_PALETTE[index % 6], 8)
  if (index % 3 === 2) b.round(x, y, z0 + 0.34 * k, 0.33 * k, 0.218 * k, 0.56 * k, 0xa83f49, 8)
  if (index % 3 === 1) b.box(x - 0.24 * k, y, z0 + 0.82 * k, 0.18 * k, 0.38 * k, 0.42 * k, 0xbc6d29)
  b.round(x, y, z0 + 1.35 * k, 0.164 * k, 0.233 * k, 0.32 * k, skin, 8)
  b.round(x, y, z0 + 1.6 * k, 0.253 * k, 0.16 * k, 0.215 * k, 0x362927, 8)
  if (index % 4 === 0) b.round(x, y, z0 + 1.77 * k, 0.337 * k, 0.155 * k, 0.12 * k, 0xf5d3a3, 8)
}
