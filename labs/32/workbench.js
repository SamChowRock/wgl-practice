const readout = document.querySelector('#report');
let previousContext;

function runWorkshop() {
  const canvas = document.querySelector('canvas');
  if (previousContext) previousContext.getExtension('WEBGL_lose_context')?.loseContext();
  canvas.replaceWith(canvas.cloneNode(false));
  const lines = [];
  function log(...parts) { lines.push(parts.join(' ')); }
  try {
    const {gl,program,pixel} = openPreview(document.querySelector('#fs').value);
    previousContext = gl;
    gl.clearColor(8/255,16/255,24/255,1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const id = gl.getUniformLocation(program,'objectId');
    const run = new Function('gl','id','W','H','log','"use strict";\n'+document.querySelector('#js').value);
    run(gl,id,gl.drawingBufferWidth,gl.drawingBufferHeight,log);
    const error = gl.getError();
    const name = ['NO_ERROR','INVALID_ENUM','INVALID_VALUE','INVALID_OPERATION','INVALID_FRAMEBUFFER_OPERATION']
      .find(key=>gl[key]===error) || '0x'+error.toString(16);
    log('练习命令',name);
    // 用户可让读端停在整数附件。显示探针总是独立观察画布。
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
    gl.readBuffer(gl.BACK);
    for (const [label,x,y] of [['背景',16,16],['船体独占',132,132],['重叠',320,132]]) {
      log(label+' RGB',pixel(x,y).slice(0,3).join(', '));
    }
  } catch(error) {
    log(error.name,error.message);
  }
  readout.textContent = lines.join('\n');
}
document.querySelector('#run').onclick = runWorkshop;
runWorkshop();
