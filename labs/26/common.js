// 两个实验共用画布初始化与单像素读回。经典脚本也可以从 file:// 打开。
function openPreview(fragmentSource) {
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false});
  if (!gl) throw new Error('此浏览器未提供 WebGL2 上下文。');
  const vertexSource = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 corners[3] = vec2[3](vec2(0,0), vec2(2,0), vec2(0,2));
      uv = corners[gl_VertexID];
      gl_Position = vec4(uv * 2.0 - 1.0, 0, 1);
    }`;
  const program = gl.createProgram();
  for (const [stage, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(stage);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.disable(gl.DITHER);
  function pixel(x, y) {
    const rgba = new Uint8Array(4);
    gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return [...rgba];
  }
  return {gl, program, pixel};
}
