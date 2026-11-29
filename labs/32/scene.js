// One fragment invocation supplies both the display color and the stable object ID.
export const probes = {
  background: {x: 16, y: 16},
  hull: {x: 132, y: 132},
  overlap: {x: 320, y: 132}
};

export function pixelAt(canvas, event) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - r.left) * canvas.width / r.width);
  const top = Math.floor((event.clientY - r.top) * canvas.height / r.height);
  return {x: Math.min(canvas.width - 1, Math.max(0, x)),
    y: canvas.height - 1 - Math.min(canvas.height - 1, Math.max(0, top))};
}

export function createScene(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false});
  if (!gl) throw Error('浏览器未能创建 WebGL 2 上下文。');
  const vertex = `#version 300 es
  const vec2 corners[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3));
  void main() { gl_Position = vec4(corners[gl_VertexID], 0., 1.); }`;
  const fragment = `#version 300 es
  precision highp float;
  precision highp int;
  uniform uint objectId;
  uniform vec2 extent;
  layout(location=0) out vec4 paint;
  layout(location=1) out uvec4 identity;
  void main() {
    vec2 p = gl_FragCoord.xy / extent;
    bool hull = objectId == 16777217u;
    if (hull) {
      if (any(greaterThan(abs(p - vec2(.42,.5)), vec2(.26,.25)))) discard;
      paint = vec4(.17,.46,.94,1.);
    } else {
      if (length((p - vec2(.64,.5))*extent) > extent.y*.36) discard;
      paint = vec4(.98,.65,.19,1.);
    }
    identity = uvec4(objectId, 0u, 0u, 1u);
  }`;
  const program = gl.createProgram();
  for (const [stage, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(stage);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const id = gl.getUniformLocation(program, 'objectId');
  gl.uniform2f(gl.getUniformLocation(program, 'extent'), canvas.width, canvas.height);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  for (const [i, format] of [gl.RGBA8, gl.RGBA32UI].entries()) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, canvas.width, canvas.height);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, tex, 0);
  }
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('拾取帧缓冲不完整');
  function draw(reverse = false) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearBufferfv(gl.COLOR, 0, [0.055, 0.10, 0.18, 1]);
    gl.clearBufferuiv(gl.COLOR, 1, [0,0,0,0]);
    for (const objectId of (reverse ? [16777218,16777217] : [16777217,16777218])) {
      gl.uniform1ui(id, objectId);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0,0,canvas.width,canvas.height, 0,0,canvas.width,canvas.height,
      gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT1);
  }
  function read(point, destination) {
    gl.readPixels(point.x, point.y, 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, destination);
  }
  draw();
  return {gl, draw, read};
}
