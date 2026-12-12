import { useEffect, useRef } from 'react'
import { buildings, enclosures, roamingPose, trees } from './zooScene'

// One faceted sphere mesh, instanced with a separate 3D transform for each
// limb, head, marking and body. Local axes are forward, up and lateral.
function sphere() {
  const vertices: number[] = []
  function vertex(i: number, j: number) {
    const a = (i * Math.PI) / 5,
      b = (j * Math.PI) / 7 - Math.PI / 2
    vertices.push(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b))
  }
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 7; j++) {
      vertex(i, j)
      vertex(i + 1, j)
      vertex(i, j + 1)
      vertex(i + 1, j)
      vertex(i + 1, j + 1)
      vertex(i, j + 1)
    }
  return new Float32Array(vertices)
}
const coats = [
  0x3a3233, 0x685747, 0xfbf4e2, 0x30262b, 0xd28a38, 0x705544, 0x82878b, 0x996872, 0xc47a3c, 0x513a2e,
  0xab6836, 0xf1ba59, 0xef8223, 0x527541, 0xff9b24, 0x302a34,
]
const black = 0x231e24,
  ivory = 0xffe7bc
function animal(parts: number[], id: number, anchor: number[], seconds: number, scene: boolean) {
  const enclosure = scene ? enclosures[id] : undefined
  const pose = enclosure && roamingPose(enclosure, id, seconds)
  const phase = seconds * 1.12 + id * 2.4
  const stride = Math.sin(phase * 3),
    walk = Math.sin(phase * 0.55),
    yaw = pose ? pose.yaw : 0.41 + 0.25 * Math.sin(phase * 0.72)
  const direction = !scene && id % 3 === 1 ? -1 : 1
  const scale = enclosure?.size ?? (id === 14 ? 10 : id < 2 ? 13 : 15)
  const coat = coats[id]
  const baseX = pose?.x ?? anchor[0] + walk * 5,
    baseY = pose?.y ?? anchor[1] + 12
  function part(x: number, y: number, z: number, a: number, b: number, c: number, color: number, angle = 0) {
    parts.push(
      baseX,
      baseY,
      scale * direction,
      yaw,
      x,
      y,
      z,
      angle,
      a,
      b,
      c,
      (color >> 16) / 255,
      ((color >> 8) & 255) / 255,
      (color & 255) / 255,
    )
  }
  const sides = [-1, 1]
  const bob = 0.06 * Math.sin(phase * 2)
  part(0, -0.06, 0, 1.55, 0.035, 0.64, 0x354a34)
  if (id === 14) {
    for (const s of sides) {
      const flap = 0.5 + 0.43 * Math.sin(phase * 4)
      for (const x of [-0.38, 0.4]) {
        part(x, 1.1 + flap, s * 0.77, 0.72, 0.16, 0.8, black)
        part(x, 1.2 + flap, s * 0.72, 0.55, 0.13, 0.62, coat)
      }
    }
    part(0, 1.28, 0, 1, 0.18, 0.17, black)
    return
  }
  if (id === 2 || id === 5 || id === 15) {
    const neck = id === 2 ? 0.42 : 0.83
    for (const s of sides) {
      part(stride * 0.18 * s, 0.55, s * 0.19, 0.075, 0.63, 0.075, 0x965825, stride * s * 0.29)
      part(0.1 + stride * 0.28 * s, 0.07, s * 0.19, 0.23, 0.08, 0.09, black)
    }
    part(-0.18, 1.2, 0, 0.91, 0.65, 0.58, coat)
    part(0.5, 1.42 + neck * 0.55, 0, 0.16, neck, 0.16, id === 15 ? 0xe6ad86 : coat, -0.23 + bob)
    part(0.7, 1.45 + neck + bob, 0, 0.31, 0.28, 0.28, coat)
    part(1.05, 1.42 + neck + bob, 0, id === 2 ? 0.54 : 0.25, 0.11, 0.13, 0xe89626)
    part(0.8, 1.53 + neck + bob, 0.23, 0.07, 0.075, 0.07, black)
    part(-0.3, 1.3, 0.44, 0.63, 0.38, 0.2, id === 2 ? 0xcbdce3 : 0x493c35)
    return
  }
  if (id === 13) {
    part(0, 0.38, 0, 1.25, 0.41, 0.57, coat)
    part(1.22, 0.33, 0, 0.84, 0.22, 0.37, 0x658e46)
    part(-1.27, 0.29, walk * 0.25, 1, 0.21, 0.26, coat)
    for (const s of sides) {
      for (const x of [-0.62, 0.61]) part(x, 0.17, s * 0.52, 0.35, 0.14, 0.21, coat)
      part(1, 0.62, s * 0.22, 0.12, 0.1, 0.1, black)
    }
    for (let k = 0; k < 6; k++) part(k * 0.27 - 0.85, 0.76, 0, 0.12, 0.12, 0.12, 0x304d28)
    return
  }
  const stocky = [3, 6, 7, 9].includes(id),
    hoof = [8, 9, 10].includes(id)
  const height = hoof ? 1.36 : stocky ? 1.04 : 1.08
  const head = height + (hoof ? 0.69 : stocky ? 0.14 : 0.4) + bob
  const radius = stocky ? 0.69 : 0.52
  for (const s of sides)
    for (const end of sides) {
      const swing = stride * s * end * 0.28
      part(
        end * 0.68 + swing * 0.32,
        height * 0.5,
        s * 0.32,
        stocky ? 0.22 : 0.14,
        height * 0.55,
        stocky ? 0.2 : 0.14,
        coat,
        swing,
      )
      part(end * 0.68 + swing * 0.85, 0.1, s * 0.32, 0.21, 0.11, 0.16, hoof ? black : coat)
    }
  part(0, height, 0, 1.1, radius, radius, coat)
  if (id === 4) part(0.82, head, 0, 0.66, 0.75, 0.72, 0x81411c)
  if (id === 9) part(0.45, 1.7, 0, 0.65, 0.45, 0.59, coat)
  if (hoof) part(0.82, 1.72, 0, 0.34, 0.63, 0.35, coat, -0.48)
  if (id === 0) part(0.97, head, 0, 0.62, 0.64, 0.62, 0xc1c0b5)
  part(1.06, head, 0, stocky ? 0.64 : 0.48, stocky ? 0.57 : 0.49, stocky ? 0.6 : 0.48, coat)
  part(
    1.44,
    head - 0.14,
    0,
    id === 7 ? 0.53 : 0.34,
    id === 7 ? 0.4 : 0.24,
    id === 7 ? 0.57 : 0.32,
    stocky ? 0x68535a : ivory,
  )
  part(1.72, head - 0.07, 0, 0.13, 0.11, 0.2, black)
  for (const s of sides) {
    part(0.91, head + 0.37, s * 0.29, 0.16, 0.22, 0.14, coat)
    part(1.34, head + 0.12, s * (stocky ? 0.45 : 0.36), 0.095, 0.1, 0.08, black)
    if (hoof) {
      part(0.85, head + 0.68, s * 0.31, 0.08, 0.43, 0.075, id === 9 ? ivory : 0x52341d, 0.37)
      if (id === 8) part(0.98, head + 0.75, s * 0.31, 0.07, 0.25, 0.07, 0x52341d, -0.45)
    }
  }
  if (id === 6) part(1.66, head + 0.27, 0, 0.13, 0.43, 0.14, ivory, -0.25)
  if (id === 12 || id === 11 || id === 8)
    for (let k = 0; k < 5; k++) {
      const x = k * 0.32 - 0.65
      if (id === 12) part(x, height + 0.21, 0.41, 0.065, 0.36, 0.105, black, k % 2 ? 0.23 : -0.18)
      else
        for (const j of [0, 1])
          part(
            x + j * 0.09,
            height + j * 0.26 - 0.07,
            0.46 - j * 0.04,
            0.09,
            0.09,
            0.09,
            id === 8 ? ivory : black,
          )
    }
  if ([0, 1, 4, 11, 12].includes(id)) {
    for (let i = 0; i < 7; i++)
      part(
        -0.91 - i * 0.14,
        height + 0.19 + Math.sin(phase + i * 0.32) * 0.22 + (id < 2 ? i * 0.1 : 0),
        i * 0.03,
        0.16,
        0.078,
        0.085,
        i === 6 ? black : coat,
      )
  }
}

function cuboid() {
  const vertices: number[] = []
  for (let axis = 0; axis < 3; axis++) {
    for (const face of [-1, 1]) {
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const point = [0, 0, 0]
        point[axis] = face
        point[(axis + 1) % 3] = u
        point[(axis + 2) % 3] = v
        vertices.push(...point)
      }
    }
  }
  return new Float32Array(vertices)
}

function scenery() {
  const solid: number[] = []
  const foliage: number[] = []
  function part(
    batch: number[],
    x: number,
    y: number,
    height: number,
    w: number,
    h: number,
    d: number,
    color: number,
    yaw = 0,
    tilt = 0,
  ) {
    batch.push(
      x,
      y,
      1,
      yaw,
      0,
      height,
      0,
      tilt,
      w,
      h,
      d,
      (color >> 16) / 255,
      ((color >> 8) & 255) / 255,
      (color & 255) / 255,
    )
  }
  for (const { fence } of enclosures) {
    fence.forEach(([x, y], index) => {
      const [nextX, nextY] = fence[(index + 1) % fence.length]
      const length = Math.hypot(nextX - x, nextY - y)
      const yaw = Math.atan2(nextY - y, nextX - x)
      const segments = Math.ceil(length / 13)
      for (let i = 0; i < segments; i++) {
        const t = i / segments
        part(solid, x + (nextX - x) * t, y + (nextY - y) * t, 4.4, 1.3, 4.4, 1.3, 0x6d5237)
      }
      for (const height of [2.8, 7.1]) {
        part(solid, (x + nextX) / 2, (y + nextY) / 2, height, length / 2, 0.9, 0.8, 0x947253, yaw)
      }
    })
  }
  for (const [x, y, width, depth, yaw, height] of buildings) {
    part(solid, x, y, 1, width * 0.54, 1, depth * 0.57, 0x8e7454, yaw)
    part(solid, x, y, height * 0.5, width * 0.48, height * 0.5, depth * 0.49, 0xe5b884, yaw)
    for (const side of [-1, 1]) {
      const eaves = side * depth * 0.27
      part(
        solid,
        x - Math.sin(yaw) * eaves,
        y + Math.cos(yaw) * eaves,
        height + depth * 0.13,
        depth * 0.33,
        1.7,
        width * 0.55,
        0xb24a32,
        yaw + Math.PI / 2,
        -side * 0.42,
      )
    }
  }
  trees.forEach(([x, y], index) => {
    const size = 0.7 + (index % 7) * 0.095
    part(solid, x, y, 5 * size, 1.7 * size, 5 * size, 1.7 * size, 0x71523b)
    part(foliage, x, y, 13 * size, 8 * size, 8 * size, 7 * size, 0x377851)
    part(
      foliage,
      x - 3 * size,
      y - 2 * size,
      17 * size,
      5.5 * size,
      6 * size,
      5.5 * size,
      index % 2 ? 0x679b4d : 0x548f54,
    )
  })
  return { solid, foliage }
}

export function ZooAnimals({
  anchors,
  moving,
  scene = false,
}: {
  anchors: number[][]
  moving: boolean
  scene?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!gl) return
    const program = gl.createProgram()!
    function shader(kind: number, src: string) {
      const sh = gl!.createShader(kind)!
      gl!.shaderSource(sh, src)
      gl!.compileShader(sh)
      gl!.attachShader(program, sh)
      gl!.deleteShader(sh)
    }
    shader(
      gl.VERTEX_SHADER,
      `#version 300 es
 layout(location=0) in vec3 vertex;
 layout(location=1) in vec4 base;
 layout(location=2) in vec4 offset;
 layout(location=3) in vec3 radius;
 layout(location=4) in vec3 pigment;
 uniform bool sceneryView;
 uniform bool boxMesh;
 out vec3 colour;
 out vec3 normal;
 void main(){
 float c=cos(offset.w),s=sin(offset.w);
 mat3 joint=mat3(c,s,0.,-s,c,0.,0.,0.,1.);
 c=cos(base.w);s=sin(base.w);
 mat3 turn=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
 vec3 p=turn*(joint*(vertex*radius)+offset.xyz);
 vec2 xy=base.xy+vec2(p.x*base.z,(-.925*p.y+.38*p.z)*abs(base.z));
 float depth=-(p.z*.925+p.y*.38)*.17;
 if(sceneryView){
   float groundY=base.y+p.z*abs(base.z);
   xy=vec2(base.x+p.x*base.z,groundY-p.y*abs(base.z)*.86);
   depth=1.-(groundY+p.y*abs(base.z)*.65)/650.;
 }
 gl_Position=vec4(xy.x/432.-1.,1.-xy.y/571.,depth,1.);
 vec3 faceNormal=vec3(0.);
 if(boxMesh){
   int face=gl_VertexID/6;
   faceNormal[face/2]=face%2==0?-1.:1.;
 }
 normal=turn*joint*(boxMesh?faceNormal:vertex/radius);
 colour=pigment;
 }`,
    )
    shader(
      gl.FRAGMENT_SHADER,
      `#version 300 es
 precision mediump float;
 in vec3 colour;
 in vec3 normal;
 out vec4 pixel;
 void main(){
 vec3 n=normalize(normal);
 float light=max(dot(n,normalize(vec3(-.35,.84,.58))),0.);
 pixel=vec4(colour*(.59+.58*light)+.06*pow(light,10.),1.);
 }`,
    )
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      return
    }
    gl.useProgram(program)
    const sceneryView = gl.getUniformLocation(program, 'sceneryView')
    const boxMesh = gl.getUniformLocation(program, 'boxMesh')
    gl.uniform1i(sceneryView, Number(scene))
    function batch(geometry: Float32Array, isBox: boolean) {
      const context = gl!
      const vao = context.createVertexArray()
      const mesh = context.createBuffer()
      const instances = context.createBuffer()
      context.bindVertexArray(vao)
      context.bindBuffer(context.ARRAY_BUFFER, mesh)
      context.bufferData(context.ARRAY_BUFFER, geometry, context.STATIC_DRAW)
      context.enableVertexAttribArray(0)
      context.vertexAttribPointer(0, 3, context.FLOAT, false, 0, 0)
      context.bindBuffer(context.ARRAY_BUFFER, instances)
      for (const [i, count, offset] of [
        [1, 4, 0],
        [2, 4, 4],
        [3, 3, 8],
        [4, 3, 11],
      ]) {
        context.enableVertexAttribArray(i)
        context.vertexAttribPointer(i, count, context.FLOAT, false, 56, offset * 4)
        context.vertexAttribDivisor(i, 1)
      }
      let count = 0
      return {
        upload(parts: number[], usage: number) {
          count = parts.length / 14
          context.bindBuffer(context.ARRAY_BUFFER, instances)
          context.bufferData(context.ARRAY_BUFFER, new Float32Array(parts), usage)
        },
        draw() {
          context.bindVertexArray(vao)
          context.uniform1i(boxMesh, Number(isBox))
          context.drawArraysInstanced(context.TRIANGLES, 0, geometry.length / 3, count)
        },
        dispose() {
          context.deleteBuffer(mesh)
          context.deleteBuffer(instances)
          context.deleteVertexArray(vao)
        },
      }
    }
    const rounded = sphere()
    const animals = batch(rounded, false)
    const staticScene = scene ? scenery() : null
    const fencesAndBuildings = staticScene && batch(cuboid(), true)
    const leaves = staticScene && batch(rounded, false)
    if (staticScene) {
      fencesAndBuildings?.upload(staticScene.solid, gl.STATIC_DRAW)
      leaves?.upload(staticScene.foliage, gl.STATIC_DRAW)
    }
    gl.enable(gl.DEPTH_TEST)
    let last = performance.now()
    function render() {
      if (document.hidden) return
      const parts: number[] = []
      const now = performance.now()
      if (moving) elapsed.current += Math.min(0.15, (now - last) / 1000)
      last = now
      const seconds = elapsed.current
      anchors.forEach((a, i) => animal(parts, i, a, seconds, scene))
      gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT)
      fencesAndBuildings?.draw()
      leaves?.draw()
      animals.upload(parts, gl!.DYNAMIC_DRAW)
      animals.draw()
    }
    render()
    document.addEventListener('visibilitychange', render)
    const timer = moving ? window.setInterval(render, 90) : undefined
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', render)
      animals.dispose()
      fencesAndBuildings?.dispose()
      leaves?.dispose()
      gl.deleteProgram(program)
    }
  }, [anchors, moving, scene])
  return <canvas ref={ref} className="zoo-animals" width={1296} height={1713} aria-hidden="true" />
}
