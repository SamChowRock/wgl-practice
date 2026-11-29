import {createScene, probes, pixelAt} from '../32/scene.js';
const canvas = document.querySelector('canvas');
const stats = document.querySelector('#stats');
const result = document.querySelector('#result');
const log = document.querySelector('#log');

function mount() {
  const scene = createScene(canvas);
  const {gl} = scene;
  const pack = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.STREAM_READ);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const destination = new Uint32Array(4);
  const {fromEvent, animationFrames, Subscription} = window.rxjs;
  const subscriptions = new Subscription();
  let latest, active, currentVersion = null;
  let version = 0, submitted = 0, discarded = 0, delivered = 0;
  const lines = [];
  function note(text) {
    lines.push(text);
    if (lines.length > 3) lines.shift();
    log.textContent = lines.join('　·　');
  }
  function counts() {
    stats.textContent = `请求 ${version}　GPU 提交 ${submitted}　已交付 ${delivered}　已丢弃 ${discarded}`;
  }
  function request(point) {
    currentVersion = ++version;
    latest = {point, version: currentVersion};
    counts();
  }
  function submit() {
    const job = latest;
    latest = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
    scene.read(job.point, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) throw Error('无法建立 GPU 完成标记');
    gl.flush();
    active = {...job, fence};
    submitted++;
    note(`提交 #${job.version}`);
    counts();
  }
  function poll() {
    const status = gl.clientWaitSync(active.fence, 0, 0);
    if (status === gl.TIMEOUT_EXPIRED) return;
    if (status === gl.WAIT_FAILED) throw Error('等待失败，停止此轮拾取');
    const job = active;
    gl.deleteSync(job.fence);
    active = null;
    if (job.version === currentVersion) {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, destination);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      delivered++;
      result.textContent = `交付 #${job.version}　像素 (${job.point.x}, ${job.point.y})　编号 ${destination[0]}`;
      note(`交付 #${job.version}`);
    } else {
      discarded++;
      note(`丢弃 #${job.version}`);
    }
    counts();
  }
  subscriptions.add(fromEvent(canvas, 'pointermove').subscribe(e => request(pixelAt(canvas,e))));
  subscriptions.add(fromEvent(canvas, 'pointerleave').subscribe(() => {
    latest = null;
    currentVersion = null;
    result.textContent = '指针已离开画布';
  }));
  subscriptions.add(fromEvent(document.querySelector('#burst'), 'click').subscribe(() => {
    request(probes.background);
    request(probes.hull);
    request(probes.overlap);
  }));
  subscriptions.add(fromEvent(document.querySelector('#stale'), 'click').subscribe(() => {
    if (active) { note('请等当前提交完成，再重放此例'); return; }
    request(probes.hull);
    submit();
    request(probes.overlap);
  }));
  subscriptions.add(fromEvent(document.querySelector('#reset'), 'click').subscribe(() => {
    if (active) { note('请等当前提交完成再重置'); return; }
    latest = null;
    currentVersion = null;
    version = submitted = delivered = discarded = 0;
    lines.length = 0;
    log.textContent = '';
    result.textContent = '等候输入';
    counts();
  }));
  subscriptions.add(animationFrames().subscribe(() => {
    try {
      if (active) poll();
      if (!active && latest) submit();
    } catch (error) {
      subscriptions.unsubscribe();
      result.textContent = error.message;
    }
  }));
  subscriptions.add(() => {
    if (active) gl.deleteSync(active.fence);
    gl.deleteBuffer(pack);
  });
  window.addEventListener('pagehide', e => {
    if (!e.persisted) subscriptions.unsubscribe();
  }, {once:false});
  request(probes.overlap);
}
try { mount(); } catch (error) { result.textContent = error.message; }
