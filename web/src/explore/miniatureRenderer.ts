import type { Level, StopId } from '../contracts'
import { miniature, sites, stride } from './miniature'

// Geometry stays on the GPU. Only the clock and camera matrix change per frame.
export function renderer(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!
  function shader(type: number, source: string) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) ?? 'Shader failed')
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 paint;
 layout(location=2) in vec3 gait;
 uniform mat4 view;
 uniform float seconds;
 out vec3 colour;
 void main(){
  vec3 p=position;
  if(gait.x>0.){
    float cycle=seconds*.49+gait.x;
    float stepAngle=seconds*5.6+gait.x;
    p.x+=sin(cycle)*gait.z + .13*gait.y*sin(stepAngle)*abs(cos(cycle));
    p.z+=.036*abs(sin(stepAngle)*cos(cycle));
  }
  gl_Position=view*vec4(p,1.);
  colour=paint;
 }`,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision mediump float;
 in vec3 colour;
 uniform bool wire;
 out vec4 pixel;
 void main(){pixel=vec4(wire ? vec3(.06,.36,.32) : colour,1.);}`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Cannot draw miniature')
  const view = gl.getUniformLocation(program, 'view'),
    clock = gl.getUniformLocation(program, 'seconds'),
    wire = gl.getUniformLocation(program, 'wire')
  const cache = new Map<
    StopId,
    {
      ends: number[]
      level: Level
      vao: WebGLVertexArrayObject
      buffer: WebGLBuffer
      count: number
      edges?: WebGLBuffer
    }
  >()
  function release(model: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; edges?: WebGLBuffer }) {
    gl.deleteVertexArray(model.vao)
    gl.deleteBuffer(model.buffer)
    if (model.edges) gl.deleteBuffer(model.edges)
  }
  function draw(
    id: StopId,
    level: Level,
    matrix: Float32Array,
    seconds: number,
    map: boolean,
    lines = false,
    visitors = 0,
  ) {
    let model = cache.get(id)
    if (!model || (!map && model.level !== level)) {
      if (model) release(model)
      const ends: number[] = []
      const data = miniature(id, level, map, map ? ends : undefined)
      model = {
        ends,
        level,
        vao: gl.createVertexArray()!,
        buffer: gl.createBuffer()!,
        count: data.length / stride,
      }
      cache.set(id, model)
      gl.bindVertexArray(model.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, model.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, stride * 4, i * 12)
      }
    }
    gl.useProgram(program)
    gl.bindVertexArray(model.vao)
    gl.uniform1f(clock, seconds)
    gl.uniform1i(wire, Number(lines))
    gl.uniformMatrix4fv(view, false, matrix)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    if (lines) {
      if (!model.edges) {
        const indices = new Uint32Array(model.count * 2)
        for (let i = 0; i < model.count; i += 3) indices.set([i, i + 1, i + 1, i + 2, i + 2, i], i * 2)
        model.edges = gl.createBuffer()!
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.edges)
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
      }
      gl.drawElements(gl.LINES, model.count * 2, gl.UNSIGNED_INT, 0)
    } else
      gl.drawArrays(
        gl.TRIANGLES,
        0,
        map ? model.ends[Math.min(visitors, model.ends.length - 1)] : model.count,
      )
    gl.bindVertexArray(null)
  }
  return {
    draw,
    dispose() {
      cache.forEach(release)
      gl.deleteProgram(program)
    },
  }
}

export interface Pose {
  yaw: number
  pitch: number
  zoom: number
  moving: boolean
  lines: boolean
  dragging: boolean
}
export function displayModel(canvas: HTMLCanvasElement, id: StopId, level: Level, pose: Pose) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) return
  const mesh = renderer(gl)
  const site = sites[id]
  const span = Math.hypot(site.span, site.depth)
  let frame = 0,
    previous = 0,
    seconds = 0
  let last = ''
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw)
    if (now - previous < 30) return
    const dt = Math.min(0.075, (now - previous) * 0.001)
    previous = now
    if (pose.moving && !pose.dragging) {
      seconds += dt
      pose.yaw += dt * 0.095
    }
    const dpr = Math.min(window.devicePixelRatio, 2)
    const width = Math.round(canvas.clientWidth * dpr),
      height = Math.round(canvas.clientHeight * dpr)
    const key = [width, height, pose.yaw, pose.pitch, pose.zoom, pose.lines].join(',')
    if (key === last || !width || !height) return
    last = key
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    gl.viewport(0, 0, width, height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const c = Math.cos(pose.yaw),
      s = Math.sin(pose.yaw),
      v = Math.cos(pose.pitch),
      u = Math.sin(pose.pitch)
    const verticalExtent = span * u + 21 * v
    const pixel =
      Math.min((width * 0.95) / span, (height * 0.92) / verticalExtent, (height * 1.48) / span) * pose.zoom
    const x = (2 * pixel) / width,
      y = (2 * pixel) / height,
      z = -1 / span
    const lift = (id === 'napier' ? 7 : 8) * v
    mesh.draw(
      id,
      level,
      new Float32Array([
        c * x,
        -s * u * y,
        s * v * z,
        0,
        -s * x,
        -c * u * y,
        c * v * z,
        0,
        0,
        v * y,
        u * z,
        0,
        0,
        -lift * y,
        0,
        1,
      ]),
      seconds,
      false,
      pose.lines,
    )
  }
  frame = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(frame)
    mesh.dispose()
  }
}
