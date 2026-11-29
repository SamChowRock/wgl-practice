const layout = {width: 400, height: 200};
const first = {left: 50, top: 20, right: 150, bottom: 70};
const cases = [
  {width: 800, height: 400, rect: first},
  {width: 400, height: 200, rect: first},
  {width: 600, height: 400, rect: {left: 240, top: 110, right: 400, bottom: 200}},
];
const page = id => document.getElementById(id);
const sheet = page('sheet');
const gl = sheet.getContext('webgl2', {antialias: false});
const background = [23, 46, 57, 255];
const ink = [72, 202, 178, 255];
const white = [255, 255, 255, 255];
function clearTo(rgba) {
  gl.clearColor(...rgba.map(channel => channel / 255));
  gl.clear(gl.COLOR_BUFFER_BIT);
}
function run() {
  const {width, height, rect} = cases[page('case').selectedIndex];
  const middle = (rect.top + rect.bottom) / 2 - 4;
  page('guide').setAttribute('y', middle);
  for (const [key, value] of Object.entries({
    x: rect.left, y: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top,
  })) page('box').setAttribute(key, value);
  page('numbers').textContent = '布局 400 × 200 CSS 像素，缓冲 ' + width + ' × ' + height
    + ' 像素。选区左上 (' + rect.left + ', ' + rect.top + ')，右下 ('
    + rect.right + ', ' + rect.bottom + ')。右边界与下边界不计入选区。';
  if (!gl) {page('report').textContent = '浏览器未能创建 WebGL 2 上下文。'; return;}
  sheet.width = width;
  sheet.height = height;
  // The two figures depict the same logical sheet even when its buffer is nonuniformly scaled.
  sheet.style.aspectRatio = '2 / 1';
  gl.disable(gl.SCISSOR_TEST);
  clearTo(background);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, height - (middle + 8) * height / layout.height, width, 8 * height / layout.height);
  clearTo(ink);
  gl.disable(gl.SCISSOR_TEST);
  try {
    eraseSelection(gl, {...rect}, {...layout});
  } catch (error) {
    page('report').textContent = '函数运行出错：' + error.message;
    return;
  }
  const cropped = gl.isEnabled(gl.SCISSOR_TEST);
  const pixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let wrong = 0, evidence = '';
  for (let y = 0; y < height; y++) {
    const cssY = layout.height * (1 - (y + 0.5) / height);
    for (let x = 0; x < width; x++) {
      const cssX = (x + 0.5) * layout.width / width;
      const inside = cssX >= rect.left && cssX < rect.right && cssY >= rect.top && cssY < rect.bottom;
      const expected = inside ? white : cssY >= middle && cssY < middle + 8 ? ink : background;
      const offset = 4 * (y * width + x);
      if (expected.every((value, i) => pixels[offset + i] === value)) continue;
      if (!wrong) evidence = '第一个差异在 (' + x + ', ' + y + ')，期待 RGBA [' +
        expected + ']，实得 [' + pixels.slice(offset, offset + 4) + ']。';
      wrong++;
    }
  }
  page('report').textContent = (wrong ? wrong + ' 个像素不符。' + evidence : '全部像素吻合。')
    + (cropped ? '裁剪仍然开启，下一次整页绘制会受限。' : '裁剪已关闭。');
}
page('case').addEventListener('change', run);
run();
