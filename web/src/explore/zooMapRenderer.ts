import {
  buildZooMesh,
  MAX_VIEWERS_PER_EXHIBIT,
  MAX_ZOO_STROLLERS,
  ZOO_STRIDE,
  type ZooMeshData,
} from './zooMap'

/** Renders the 3D Zoo animals, enclosure props, and dynamic human crowd onto the MapLibre WebGL context. */
export function zooMapRenderer(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!
  function compile(type: number, source: string) {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, source)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) ?? 'Zoo shader failed')
    }
    gl.attachShader(program, sh)
    gl.deleteShader(sh)
  }

  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_color;
layout(location=2) in vec3 a_normal;
layout(location=3) in vec4 a_pose;
layout(location=4) in vec4 a_roam;
layout(location=5) in float a_mode;

uniform mat4 view;
uniform float seconds;

out vec3 v_color;
out vec3 v_normal;

void main() {
  vec3 p = a_pos;
  vec3 n = a_normal;
  vec2 worldXY = a_pose.xy;

  if (a_mode > 0.5 && a_mode < 1.5) {
    float cycle = seconds * a_pose.w + a_roam.x;
    float stepAngle = seconds * 5.6 + a_roam.x;
    float walkAmp = a_roam.y;
    float turnMode = a_roam.z;
    float cCyc = cos(cycle);
    float dirTurn = turnMode > 0.5 ? (1.0 - smoothstep(-0.22, 0.22, cCyc)) * 3.14159265 : 0.0;
    float activeStep = turnMode > 0.5 ? abs(cCyc) : 0.45;
    p.x += 0.13 * a_roam.w * sin(stepAngle) * activeStep;
    if (p.z > 0.025) p.z += 0.036 * abs(sin(stepAngle) * cCyc);
    float yaw = a_pose.z + dirTurn;
    float c = cos(yaw), s = sin(yaw);
    p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    float travel = sin(cycle) * walkAmp;
    float cb = cos(a_pose.z), sb = sin(a_pose.z);
    worldXY += (turnMode > 0.5 ? vec2(cb, sb) : vec2(-sb, cb)) * travel;
  } else if (a_mode > 1.5 && a_mode < 2.5) {
    float t = seconds * a_pose.w + a_roam.x;
    float rx = a_roam.y, ry = a_roam.z;
    worldXY += vec2(rx * cos(t), ry * sin(t));
    vec2 vel = vec2(-rx * sin(t), ry * cos(t));
    float yaw = (abs(rx) + abs(ry) > 0.05) ? atan(vel.y, vel.x) : a_pose.z;
    float sw = a_roam.w;
    float gaitPhase = seconds * 5.2 + a_roam.x;
    if (sw > 9.0) {
      p.z += sin(seconds * 2.8 + a_roam.x) * (sw - 10.0);
    } else if (sw < -9.0) {
      p.y += sin(seconds * 3.4 + a_roam.x) * (-sw - 10.0);
    } else if (abs(sw) > 0.001) {
      p.x += sin(gaitPhase) * sw * 0.34;
    }
    if (p.z > 0.06 && a_pose.w > 0.01) {
      p.z += 0.04 * abs(sin(gaitPhase));
    }
    float c = cos(yaw), s = sin(yaw);
    p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  } else if (a_mode > 2.5 && a_mode < 3.5) {
    if (abs(a_roam.w) > 0.001) {
      p.y += sin(seconds * 2.1 + a_roam.x) * a_roam.w;
    }
    float c = cos(a_pose.z), s = sin(a_pose.z);
    p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  } else if (a_mode > 3.5) {
    float t = seconds * a_pose.w + a_roam.x;
    float rx = a_roam.y, ry = a_roam.z;
    worldXY += vec2(rx * cos(t), ry * sin(t));
    vec2 vel = vec2(-rx * sin(t), ry * cos(t));
    float yaw = atan(vel.y, vel.x);
    if (abs(a_roam.w) > 0.001) {
      p.z += abs(p.y) * sin(seconds * 11.5 + a_roam.x) * a_roam.w;
    }
    p.z += 0.32 * sin(seconds * 2.8 + a_roam.x);
    float c = cos(yaw), s = sin(yaw);
    p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  } else {
    float c = cos(a_pose.z), s = sin(a_pose.z);
    p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  }

  gl_Position = view * vec4(worldXY + p.xy, p.z, 1.0);
  v_color = a_color;
  v_normal = n;
}`,
  )

  compile(
    gl.FRAGMENT_SHADER,
    `#version 300 es
precision mediump float;
in vec3 v_color;
in vec3 v_normal;
out vec4 pixel;
void main() {
  float nLen = length(v_normal);
  vec3 lit = v_color;
  if (nLen > 0.01) {
    vec3 n = v_normal / nLen;
    float sun = max(dot(n, normalize(vec3(-0.35, -0.42, 0.84))), 0.0);
    lit = v_color * (0.68 + 0.42 * sun);
  }
  pixel = vec4(lit, 1.0);
}`,
  )

  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'Cannot link zoo shader')
  }

  const uView = gl.getUniformLocation(program, 'view')
  const uSeconds = gl.getUniformLocation(program, 'seconds')

  let mesh: ZooMeshData | undefined
  let vao: WebGLVertexArrayObject | undefined
  let buffer: WebGLBuffer | undefined

  function ensureUploaded() {
    if (mesh && vao && buffer) return mesh
    mesh = buildZooMesh()
    vao = gl.createVertexArray()!
    buffer = gl.createBuffer()!
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW)

    const attrs: Array<[number, number, number]> = [
      [0, 3, 0],
      [1, 3, 3],
      [2, 3, 6],
      [3, 4, 9],
      [4, 4, 13],
      [5, 1, 17],
    ]
    for (const [loc, size, floatOffset] of attrs) {
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, ZOO_STRIDE * 4, floatOffset * 4)
    }
    gl.bindVertexArray(null)
    return mesh
  }

  function draw(matrix: Float32Array, seconds: number, zooPercent: number, exhibitPercents: number[]) {
    const data = ensureUploaded()
    gl.useProgram(program)
    gl.bindVertexArray(vao!)
    gl.uniform1f(uSeconds, seconds)
    gl.uniformMatrix4fv(uView, false, matrix)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)

    const strollers = Math.max(
      8,
      Math.min(MAX_ZOO_STROLLERS, Math.round((zooPercent / 100) * MAX_ZOO_STROLLERS)),
    )
    const endVertex = data.strollerEnds[strollers - 1] ?? data.baseEnd
    gl.drawArrays(gl.TRIANGLES, 0, endVertex)

    for (let i = 0; i < data.exhibitRanges.length; i++) {
      const range = data.exhibitRanges[i]
      const pct = exhibitPercents[i] ?? zooPercent
      const count = Math.max(
        1,
        Math.min(MAX_VIEWERS_PER_EXHIBIT, Math.round((pct / 100) * MAX_VIEWERS_PER_EXHIBIT)),
      )
      const countVerts = range.perVisitor[count - 1] - range.start
      if (countVerts > 0) gl.drawArrays(gl.TRIANGLES, range.start, countVerts)
    }

    gl.bindVertexArray(null)
  }

  return {
    draw,
    dispose() {
      if (vao) gl.deleteVertexArray(vao)
      if (buffer) gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
