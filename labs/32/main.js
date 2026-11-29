import {createScene, probes, pixelAt} from './scene.js';
const canvas = document.querySelector('canvas');
const result = document.querySelector('#result');
try {
  const scene = createScene(canvas);
  const values = new Uint32Array(4);
  let point = probes.overlap;
  function inspect(next) {
    point = next;
    scene.read(point, values);
    result.textContent = `像素 (${point.x}, ${point.y})　编号 ${values[0]}　读回 [${values.join(', ')}]`;
  }
  canvas.addEventListener('click', event => inspect(pixelAt(canvas,event)));
  for (const button of document.querySelectorAll('[data-point]')) {
    button.onclick = () => inspect(probes[button.dataset.point]);
  }
  document.querySelector('#reverse').onchange = event => {
    scene.draw(event.target.checked);
    inspect(point);
  };
  inspect(point);
} catch (error) { result.textContent = error.message; }
