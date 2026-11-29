// 每次运行创建新画布，故意清除上次练习遗留的 GL 绑定与错误状态。
function mountWorkbench(fragment, setup, measure) {
  const editor = document.querySelector('textarea');
  const report = document.querySelector('#readout');
  let gl;
  function run() {
    const previous = document.querySelector('canvas');
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    previous.replaceWith(previous.cloneNode(false));
    try {
      const preview = openPreview(fragment);
      gl = preview.gl;
      const inputs = setup(preview);
      const program = new Function(...Object.keys(inputs), '"use strict";\n' + editor.value);
      program(...Object.values(inputs));
      const error = gl.getError();
      const name = ['NO_ERROR','INVALID_ENUM','INVALID_VALUE','INVALID_OPERATION','INVALID_FRAMEBUFFER_OPERATION']
        .find(key => gl[key] === error) || '0x' + error.toString(16);
      report.textContent = '练习代码执行后　' + name + '\n' + measure(preview);
    } catch (error) {
      report.textContent = error.name + '　' + error.message;
    }
  }
  document.querySelector('#run').onclick = run;
  run();
}
