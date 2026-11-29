function startMap() {
  const {gl, program, pixel} = openPreview(`#version 300 es
    precision highp float;
    uniform sampler2D sheet;
    in vec2 uv; out vec4 color;
    void main() { color = texture(sheet, uv); }`);
  const sheet = gl.getUniformLocation(program, 'sheet');
  const sea = [24,64,108,255], land = [184,208,92,255], sand = [240,190,104,255];
  const rows = [[sea,sea,land,land], [sea,sea,land,sand], [sea,land,sand,sand], [land,land,sand,sea]];
  const map = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,4,4,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rows.flat(2)));
  const parameters = (filter) => [
    [gl.TEXTURE_MIN_FILTER,filter], [gl.TEXTURE_MAG_FILTER,filter],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]
  ];
  for (const [name,value] of parameters(gl.NEAREST)) gl.texParameteri(gl.TEXTURE_2D,name,value);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, map);
  function makeSampler(filter) {
    const sampler = gl.createSampler();
    for (const [name,value] of parameters(filter)) gl.samplerParameteri(sampler,name,value);
    return sampler;
  }
  const sharp = makeSampler(gl.NEAREST), smooth = makeSampler(gl.LINEAR);
  const mode = document.querySelector('#mode');
  function draw() {
    const pair = mode.value === 'swap' ? [smooth,sharp] : [sharp,mode.value === 'base' ? smooth : null];
    const lines = [];
    for (let unit=0; unit<2; unit++) {
      gl.bindSampler(unit,pair[unit]);
      gl.uniform1i(sheet,unit);
      gl.viewport(unit*248,0,248,244);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const rgb = pixel(unit*248+108,91).slice(0,3);
      const expected = pair[unit] === smooth ? [64,100,104] : sea.slice(0,3);
      const pass = rgb.every((v,i) => Math.abs(v-expected[i]) <= 1);
      lines.push('单元 '+unit+'　实测 RGB '+rgb.join(', ')+'　预测 '+expected.join(', ')+'　'+(pass?'通过':'检查差异'));
    }
    document.querySelector('#report').textContent = '每窗在 (108, 91) 读取一个画布像素\n'+lines.join('\n');
  }
  mode.onchange=draw;
  draw();
}
try { startMap(); } catch (error) { document.querySelector('#report').textContent=error.message; }
