function startPatch() {
  const {gl,program,pixel} = openPreview(`#version 300 es
    precision highp float;
    uniform highp sampler2D heights;
    in vec2 uv; out vec4 color;
    void main() {float h = texture(heights,uv).r; color = vec4(h,h,h,1);}`);
  gl.uniform1i(gl.getUniformLocation(program,'heights'),0);
  const target = gl.TEXTURE_2D;
  gl.bindTexture(target,gl.createTexture());
  gl.texStorage2D(target,1,gl.R8,7,4);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const original = new Uint8Array(28).fill(24);
  const tight = new Uint8Array([64,128,192,96,160,224]);
  const padded = new Uint8Array([64,128,192,255,96,160,224]);
  const atlas = new Uint8Array([0,0,0,0,0, 0,64,128,192,0, 0,96,160,224,0, 0,0,0,0,0]);
  const mode = document.querySelector('#mode');
  function draw() {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texSubImage2D(target,0,0,0,7,4,gl.RED,gl.UNSIGNED_BYTE,original);
    const cropped = mode.value === 'atlas';
    const aligned = ['padded','short'].includes(mode.value);
    const bytes = cropped ? atlas : mode.value === 'padded' ? padded : tight;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,aligned ? 4 : 1);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH,cropped ? 5 : 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,cropped ? 1 : 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS,cropped ? 1 : 0);
    gl.texSubImage2D(target,0,2,1,3,2,gl.RED,gl.UNSIGNED_BYTE,bytes);
    const error = gl.getError();
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    gl.viewport(0,0,448,256);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const failed = mode.value === 'short';
    let pass = error === (failed ? gl.INVALID_OPERATION : gl.NO_ERROR);
    const rows = [];
    for (let y=3; y>=0; y--) {
      const values = [];
      for (let x=0; x<7; x++) {
        const actual = pixel(x*64+32,y*64+32)[0];
        const inside = x>=2 && x<5 && y>=1 && y<3;
        const expected = inside && !failed ? tight[(y-1)*3+x-2] : 24;
        pass = pass && actual === expected;
        values.push(String(actual).padStart(3));
      }
      rows.push('y='+y+'　'+values.join(' '));
    }
    const name = error === gl.NO_ERROR ? 'NO_ERROR' : error === gl.INVALID_OPERATION ? 'INVALID_OPERATION' : error.toString(16);
    document.querySelector('#report').textContent = '源 '+bytes.length+' 字节　行距 '+(cropped?5:aligned?4:3)+' 字节　'+name+'\n'+rows.join('\n')+'\n'+(pass?'通过 · 错误码与 28 格读数均符合预测':'检查差异');
  }
  mode.onchange=draw;
  draw();
}
try { startPatch(); } catch (error) { document.querySelector('#report').textContent=error.message; }
