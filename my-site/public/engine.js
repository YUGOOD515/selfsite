// A small paper renderer. Everything on screen is a sheet, a cut-out or a strip,
// lit by one lamp and drawn with one camera, so nothing has to be swapped mid-motion.
const { sin, cos, tan, sqrt, hypot, min, max } = Math;
export const FOV = 0.5;

export const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
export const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const size = (s, y = s, z = s) => new Float32Array([s, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
export const turnX = (a, c = cos(a), s = sin(a)) => new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
export const turnY = (a, c = cos(a), s = sin(a)) => new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
export const turnZ = (a, c = cos(a), s = sin(a)) => new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const chain = (...m) => m.reduce(mul);

const HEAD = `#version 300 es
precision highp float; precision highp sampler2DShadow;`;
const VERTEX = `${HEAD}
uniform mat4 VP, M, LP; uniform vec2 S; uniform vec4 D; uniform int mode;
out vec3 N, W; out vec2 uv; out vec4 Q;
#ifdef STRIP
in vec3 p, n; in vec2 t;
void main(){ uv = t; N = n; W = p;
#else
in vec2 g;
void main(){
  vec3 q, m; uv = g;
  if (mode == 2) { // a leaf hinged at the bottom edge, curling as it turns
    float v = g.y * S.y, k = D.y / S.y, f = D.x + k * v;
    q = abs(k) < 1e-4 ? vec3(0., cos(D.x) * v, sin(D.x) * v) : vec3(0., (sin(f) - sin(D.x)) / k, (cos(D.x) - cos(f)) / k);
    q.x = (g.x - .5) * S.x; m = vec3(0., -sin(f), cos(f));
  } else if (mode == 1) { // a sheet coming off a roll that travels along x
    q = vec3(D.x + g.x * S.x, D.z, D.y + (1. - g.y) * S.y); m = vec3(0., 1., 0.);
    float o = q.x - D.w;
    if (o > 0.) { float r = .62 - .012 * min(o, 24.), a = o / r; q.x = D.w + (r + D.z) * sin(a); q.y = r - (r - D.z) * cos(a); m = vec3(-sin(a), cos(a), 0.); }
  } else { q = vec3((g.x - .5) * S.x, g.y * S.y, 0.); m = vec3(0., 0., 1.); }
  W = (M * vec4(q, 1.)).xyz; N = mat3(M) * m;
#endif
  Q = LP * vec4(W, 1.);
#ifdef DEPTH
  gl_Position = Q;
#else
  gl_Position = VP * vec4(W, 1.);
#endif
}`;
const FRAGMENT = `${HEAD}
in vec3 N, W; in vec2 uv; in vec4 Q;
uniform sampler2D A, B; uniform sampler2DShadow Z; uniform int kind;
uniform vec3 ink, stock, back, bg, shade, eye; uniform vec4 range; uniform float fade, depth, texel, two; out vec4 o;
float shadow(vec3 n){
  vec3 q = Q.xyz * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.;
  float s = 0., r = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283;
  for (int i = 0; i < TAPS; i++) { float a = float(i) * 2.39996 + r, d = sqrt((float(i) + .5) / float(TAPS)) * texel; s += texture(Z, vec3(q.xy + d * vec2(cos(a), sin(a)), q.z - .0016)); }
  vec2 e = smoothstep(.5, .42, abs(q.xy - .5));
  return (1. - s / float(TAPS)) * e.x * e.y;
}
void main(){
  bool f = gl_FrontFacing; vec4 c; float a = 1., glow = 0.;
  if (kind == 4) { // the table: only its shadow shows
    o = vec4(mix(bg, shade, shadow(vec3(0., 1., 0.)) * depth * fade), 1.); return;
  }
  if (kind == 0 || kind == 3) { c = texture(A, uv); a = c.a; c.rgb = mix(stock, ink, c.r / max(c.a, .004)); if (kind == 3) a = c.a; }
  else if (kind == 1) {
    if (f) c = texture(A, uv); else c = two > .5 ? texture(B, vec2(uv.x, 1. - uv.y)) : vec4(back, texture(A, uv).a);
    a = c.a; c.rgb /= max(c.a, .004);
  }
#ifdef STRIP
  else {
    if (uv.x < range.x || uv.x > range.y) discard;
    vec2 k = vec2((uv.x - range.x) / (range.y - range.x), uv.y);
    c = f ? texture(A, k) : vec4(back, 1.);
    if (!f) { vec2 g = vec2(uv.x * 15. + mod(floor(uv.y * 18.), 2.) * .5, uv.y * 18.); float q = length(vec2(fract(g.x) - .5, (fract(g.y) - .5) * .83)), e = fwidth(uv.y * 18.); c.rgb *= mix(1., mix(.78, 1., smoothstep(-e, e, q - .2 - .16 * uv.y)), clamp(1.4 - e, 0., 1.)); }
    vec2 h = vec2((fract(uv.x * 17.) - .5) / 17., min(abs(uv.y - .036), abs(uv.y - .964)));
    float d = length(h), w = fwidth(d) + 1e-5; a = smoothstep(.0105 - w, .0105 + w, d);
  }
#endif
  if (kind != 3) { float w = max(fwidth(a), 1e-4); a = clamp((a - .5) / w + .5, 0., 1.); }
  if (a < .02) discard;
#ifdef DEPTH
  if (a < .5) discard; o = vec4(1.);
#else
  vec3 n = normalize(N) * (f ? 1. : -1.), L = normalize(vec3(-.42, .8, .62)), v = normalize(eye - W);
  float l = dot(n, L), s = shadow(n) * smoothstep(-.05, .3, l);
  vec3 col = c.rgb * mix(.7, 1.02, smoothstep(-.3, .78, l));
  col = mix(col, col * mix(shade, vec3(1.), .42), s * .62);
  col += pow(max(dot(n, normalize(L + v)), 0.), 34.) * .07 * (1. - s);
  col = mix(bg, col, fade);
  o = kind == 3 ? vec4(ink * a * .84, a * .84) * fade : vec4(col, a);
#endif
}`;

export function createEngine(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const small = matchMedia('(max-width: 700px)').matches;
  const build = (...flags) => {
    const program = gl.createProgram();
    const extra = flags.map((f) => `\n#define ${f}`).join('') + `\n#define TAPS ${small ? 9 : 16}\n`;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source.replace('sampler2DShadow;', 'sampler2DShadow;' + extra));
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const at = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--; ) {
      const { name } = gl.getActiveUniform(program, i);
      at[name] = gl.getUniformLocation(program, name);
    }
    gl.useProgram(program);
    gl.uniform1i(at.A, 0);
    gl.uniform1i(at.B, 1);
    gl.uniform1i(at.Z, 2);
    return { program, at };
  };
  const programs = [[build(), build('STRIP')], [build('DEPTH'), build('STRIP', 'DEPTH')]];

  const layout = (program, buffer, list, stride) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [name, n, offset] of list) {
      const at = gl.getAttribLocation(program, name);
      if (at < 0) continue;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride, offset);
    }
    return vao;
  };
  // One grid serves every flat thing. Long sheets need the columns, leaves the rows.
  const G = 28, points = [], faces = [];
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) points.push(i / G, j / G);
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const a = j * (G + 1) + i, b = a + G + 1;
      faces.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const grid = gl.createBuffer(), index = gl.createBuffer(), ribbon = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, grid);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  const vaos = programs.map(([flat, strip]) => {
    const a = layout(flat.program, grid, [['g', 2, 0]], 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
    return [a, layout(strip.program, ribbon, [['p', 3, 0], ['n', 3, 12], ['t', 2, 24]], 32)];
  });

  const RES = small ? 1024 : 2048;
  const map = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, RES, RES);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const texture = (source, old) => {
    const t = old || gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8);
    return t;
  };
  const free = (t) => t && gl.deleteTexture(t);

  const cam = {};
  // Camera: a point to look at, how far, how steep, and a lens shift that moves the
  // subject on screen without changing its perspective.
  function look({ x, y, z, d, pitch, yaw, sx, sy }) {
    const W = canvas.clientWidth, H = canvas.clientHeight, a = W / H, f = 1 / tan(FOV / 2);
    const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), si = sin(yaw);
    const e = [x + d * si * cp, y + d * sp, z + d * cy * cp];
    const r = [cy, 0, -si], b = [si * cp, sp, cy * cp], u = [-si * sp, cp, -cy * sp];
    const dot = (k) => -(k[0] * e[0] + k[1] * e[1] + k[2] * e[2]);
    const view = new Float32Array([r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, dot(r), dot(u), dot(b), 1]);
    const n = d * 0.12, far = d * 5;
    const lens = new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + n) / (n - far), -1, 0, 0, (2 * far * n) / (n - far), 0]);
    Object.assign(cam, { eye: e, r, u, b, d, a, f, sx, sy, W, H, vp: mul(lens, view) });
    return cam;
  }
  function lamp(x, y, z, R) {
    const l = hypot(-0.42, 0.8, 0.62), b = [-0.42 / l, 0.8 / l, 0.62 / l];
    const k = hypot(b[2], b[0]), r = [b[2] / k, 0, -b[0] / k];
    const u = [b[1] * r[2], b[2] * r[0] - b[0] * r[2], -b[1] * r[0]];
    const c = [x, y, z], dot = (v) => -(v[0] * c[0] + v[1] * c[1] + v[2] * c[2]) / R;
    return new Float32Array([r[0] / R, u[0] / R, -b[0] / R / 2.4, 0, r[1] / R, u[1] / R, -b[1] / R / 2.4, 0, r[2] / R, u[2] / R, -b[2] / R / 2.4, 0, dot(r), dot(u), -dot(b) / 2.4, 1]);
  }

  let scale = min(devicePixelRatio || 1, 2), slow = 0;
  function resize() {
    const W = canvas.clientWidth, H = canvas.clientHeight, k = min(scale, sqrt(5.2e6 / (W * H)));
    const w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  // If the machine cannot hold a steady frame, give up pixels before motion.
  function pace(ms) {
    slow = ms > 24 ? slow + 1 : max(0, slow - 0.4);
    if (slow > 22 && scale > 1) { scale = max(1, scale - 0.35); slow = 0; resize(); }
  }

  const EMPTY = new Float32Array(4), I = move(0, 0, 0);
  function draw(items, strip, look, light) {
    const lp = lamp(...light);
    if (strip.verts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbon);
      gl.bufferData(gl.ARRAY_BUFFER, strip.verts, gl.STREAM_DRAW);
    }
    for (let pass = 1; pass >= 0; pass--) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass ? frame : null);
      if (pass) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.viewport(0, 0, RES, RES); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 3); }
      else {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.clearColor(...look.bg, 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, map);
      }
      gl.clear(gl.DEPTH_BUFFER_BIT | (pass ? 0 : gl.COLOR_BUFFER_BIT));
      if (!pass) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      for (let s = 0; s < 2; s++) {
        const { program, at } = programs[pass][s];
        gl.useProgram(program);
        gl.bindVertexArray(vaos[pass][s]);
        gl.uniformMatrix4fv(at.LP, false, lp);
        if (!pass) {
          gl.uniformMatrix4fv(at.VP, false, cam.vp);
          gl.uniform3fv(at.eye, cam.eye);
          gl.uniform3fv(at.bg, look.bg);
          gl.uniform3fv(at.shade, look.shade);
          gl.uniform1f(at.depth, look.depth);
          gl.uniform1f(at.texel, (look.soft || 5) / RES);
        }
        const bind = (item) => {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, item.a || null);
          if (item.b) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, item.b); }
          gl.uniform1i(at.kind, item.kind);
          if (pass) return;
          gl.uniform1f(at.two, item.b ? 1 : 0);
          gl.uniform1f(at.fade, item.fade ?? 1);
          if (item.ink) gl.uniform3fv(at.ink, item.ink);
          if (item.stock) gl.uniform3fv(at.stock, item.stock);
          gl.uniform3fv(at.back, item.back || look.rose);
        };
        if (s) {
          for (const part of strip.parts || []) {
            bind({ ...part, kind: 2, back: look.back });
            gl.uniform4f(at.range, part.from, part.to, 0, 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, part.first, part.count);
          }
        } else
          for (const item of items) {
            if (pass && (item.kind > 2 || item.flat)) continue;
            bind(item);
            gl.uniformMatrix4fv(at.M, false, item.m || I);
            gl.uniform2f(at.S, item.w, item.h);
            gl.uniform1i(at.mode, item.mode || 0);
            gl.uniform4fv(at.D, item.d || EMPTY);
            const stamp = !pass && item.kind === 3;
            if (stamp) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
            gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
            if (stamp) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND); gl.depthMask(true); }
          }
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }
    gl.bindVertexArray(null);
  }
  return { gl, texture, free, look, draw, resize, pace, cam };
}
