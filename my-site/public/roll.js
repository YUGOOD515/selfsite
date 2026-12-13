// One narrow triangle strip per print. The mesh and pointer hit testing share
// the projected points computed in proof.js. Keep textures resident while open.
const vertex = `
  attribute vec4 point;
  attribute float height;
  uniform vec2 size;
  varying vec2 uv;
  varying float x;
  void main() {
    uv = point.zw;
    x = point.x - size.x * .5;
    // Inverse projected height restores perspective-correct interpolation.
    // Otherwise thin rules zigzag along the diagonal of every triangle.
    gl_Position = vec4(point.xy / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.) * (size.y / height);
  }
`;
const fragment = `
  precision highp float;
  uniform sampler2D artwork;
  uniform float radius;
  uniform float approach;
  uniform float feather;
  varying vec2 uv;
  varying float x;
  void main() {
    float edge = abs(x) / radius;
    float fade = smoothstep(.51, 1., edge);
    float shade = edge * edge * (.12 + .29 * edge * edge);
    vec4 ink = texture2D(artwork, uv);
    ink.rgb = mix(ink.rgb, vec3(.11,.07,.10), min(1.,shade) * approach);
    ink.a *= 1. - approach * fade;
    ink.a *= smoothstep(0., feather, min(uv.y, 1. - uv.y));
    gl_FragColor = vec4(ink.rgb * ink.a, ink.a);
  }
`;

export function createRoll(paper, repaint) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const point = gl.getAttribLocation(program, 'point');
  const height = gl.getAttribLocation(program, 'height');
  gl.enableVertexAttribArray(point);
  gl.enableVertexAttribArray(height);
  gl.vertexAttribPointer(point, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(height, 1, gl.FLOAT, false, 20, 16);
  const size = gl.getUniformLocation(program, 'size');
  const radius = gl.getUniformLocation(program, 'radius');
  const approach = gl.getUniformLocation(program, 'approach');
  const feather = gl.getUniformLocation(program, 'feather');
  const textures = new Map();
  canvas.addEventListener('webglcontextlost', () => {
    canvas.hidden = true;
    textures.clear();
    repaint();
  });
  canvas.hidden = true;
  paper.after(canvas);
  function begin(w, h, half, t, height) {
    if (gl.isContextLost()) return false;
    canvas.hidden = false;
    if (canvas.width !== paper.width || canvas.height !== paper.height) {
      canvas.width = paper.width;
      canvas.height = paper.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.uniform2f(size, w, h);
    gl.uniform1f(radius, half);
    gl.uniform1f(approach, t);
    gl.uniform1f(feather, (1.6 * h) / (height * canvas.height));
    gl.clear(gl.COLOR_BUFFER_BIT);
    return true;
  }
  function draw(image, vertices) {
    if (!textures.has(image)) {
      const texture = gl.createTexture();
      textures.set(image, texture);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
    } else gl.bindTexture(gl.TEXTURE_2D, textures.get(image));
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, vertices.length / 5);
  }
  function releaseTextures() {
    for (const texture of textures.values()) gl.deleteTexture(texture);
    textures.clear();
  }
  function clear() {
    canvas.hidden = true;
    releaseTextures();
  }
  return { begin, draw, clear, releaseTextures };
}
