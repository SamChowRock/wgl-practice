import {newWorld, update, advance, togglePause, DOCK} from './world.js';
import {sceneFrame} from './scene.js';
import {createNative} from './native.js';
import {bindDirectionPad} from './direction-pad.js';

const {fromEvent,merge,scan,map,startWith,filter,withLatestFrom,animationFrames,Subscription,Subject}=window.rxjs;
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const stage=Math.max(17, Math.min(25, Number(params.get('chapter')) || 25));
const engine=params.get('engine')==='native' ? 'native' : params.get('engine')==='three'||stage>=23 ? 'three' : 'native';
const canvas=$('sky'), subscription=new Subscription();
const controls=new AbortController();
let world=newWorld(), bank=0, last=null, lost=false, renderer, width=0, height=0;
let coordinatePreview=false;
let orbit=Number($('orbit').value);
const listen=(element,type,handler)=>element.addEventListener(type,handler,{signal:controls.signal});
function resetClock(){last=null;bank=0;}
function fresh(){pad.clear();world=newWorld();resetClock();}
function pause(){pad.clear();world=togglePause(world);resetClock();}
$('mode').textContent='第 '+stage+' 章 · '+(engine==='three'?'Three.js':'WebGL 2');
$('back').href='../chapters/'+stage+'.html';
$('back').textContent='← 返回第 '+stage+' 章';
$('clock-link').hidden=stage!==19;
$('rule-hud').hidden=stage<20 || stage===23;
$('direction-pad').hidden=stage===17;
$('help').textContent=stage===17?'本章展示静态场景。第 18 章开始驾驶。':'按住屏幕箭头、方向键或 WASD 移动，松开即停。';
$('engine').closest('label').hidden=stage<23;
document.querySelector('.panel').hidden=stage<21;
$('context').hidden=stage<22;
$('pause').hidden=stage===17;
$('engine').value=engine;
$('engine').disabled=stage<23;
$('batch').disabled=engine==='three'||stage<21;
$('post').disabled=stage<21;
$('stars').disabled=stage<21;
$('count').textContent=stage<21?'75':$('stars').value;
$('orbitLabel').hidden=stage<25||engine!=='three';
$('context').disabled=stage<22;
$('pause').disabled=stage<18;
if(stage<20) $('mission').textContent=stage===17?'检查第一屏的几何、尺寸与位置。':'练习移动、松键与暂停；本章关闭碰撞及倒计时。';
if(stage===23) $('mission').textContent='单船对照：移动飞船，切换渲染器并比较相同初始画面。';
listen($('engine'),'change',()=>{params.set('engine',$('engine').value);location.search=params;});
listen($('pause'),'click',pause);listen($('restart'),'click',fresh);
listen($('orbit'),'input',()=>{orbit=Number($('orbit').value);});
listen($('stars'),'input',()=>{$('count').textContent=$('stars').value;});
const names={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',ArrowUp:'up',KeyW:'up'};
const editable=e=>e.target instanceof HTMLElement && e.target.matches('input,select,textarea');
const down=fromEvent(window,'keydown').pipe(filter(e=>!editable(e)));
const up=fromEvent(window,'keyup');
const screenEdges=new Subject();
const pad=bindDirectionPad($('direction-pad'),listen,edge=>screenEdges.next(edge),
  ()=>stage>=18 && (renderer || coordinatePreview) && !lost && world.phase==='playing');
listen(canvas,'pointerdown',()=>canvas.focus({preventScroll:true}));
listen(window,'blur',()=>pad.clear());
listen(document,'visibilitychange',()=>{if(document.hidden)pad.clear();});
const edges=merge(
  screenEdges,
  down.pipe(filter(e=>Boolean(names[e.code])),map(e=>{e.preventDefault();return {code:e.code,on:true};})),
  up.pipe(filter(e=>Boolean(names[e.code])),map(e=>({code:e.code,on:false}))),
  fromEvent(window,'blur').pipe(map(()=>null)),
  fromEvent(document,'visibilitychange').pipe(filter(()=>document.hidden),map(()=>null))
);
const input=edges.pipe(scan((held,edge)=>{
  if(!edge)return new Map();
  const next=new Map(held);
  if(edge.on)next.set(edge.code,edge.direction || names[edge.code]);else next.delete(edge.code);
  return next;
},new Map()),startWith(new Map()),map(held=>{
  const has=direction=>Array.from(held.values()).includes(direction);
  return {x:Number(has('right'))-Number(has('left')),y:Number(has('up'))-Number(has('down'))};
}));
subscription.add(down.pipe(filter(e=>!e.repeat)).subscribe(e=>{
  if(e.code==='KeyP'&&stage>=18)pause();
  if(e.code==='KeyR')fresh();
}));
listen(document,'visibilitychange',resetClock);

let factory = createNative;
function rebuild(){renderer=factory(canvas);width=0;height=0;resetClock();}
listen(canvas,'webglcontextlost',e=>{
  e.preventDefault();lost=true;pad.clear();resetClock();
  $('state').textContent='上下文丢失 · 等待恢复';
});
listen(canvas,'webglcontextrestored',()=>{
  // Browser-generated events may run microtasks between listeners. Rebuild after dispatch.
  setTimeout(()=>{
    if(controls.signal.aborted || canvas.getContext('webgl2').isContextLost())return;
    try{
      renderer?.dispose();
      rebuild();
      lost=false;
    }catch(error){
      $('state').textContent=error.message;
    }
  },0);
});
listen($('context'),'click',()=>{
  if(lost)return;
  const ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
  if(!ext){$('help').textContent='当前环境没有提供 WEBGL_lose_context 扩展。';return;}
  ext.loseContext();setTimeout(()=>ext.restoreContext(),750);
});
function resize(){
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(w!==width||h!==height){renderer?.resize(w,h);width=w;height=h;}
}
const phases={playing:'航行中',paused:'已暂停',won:'已返港 · 任务完成',lost:'任务结束 · 按 R 重开'};
let sample=0, drawTime=0, frameTime=0;
const previewShip=$('coordinate-preview').querySelector('.preview-ship');
const previewDock=$('coordinate-preview').querySelector('.preview-dock');
function drawCoordinatePreview(view){
  function place(el,x,y){
    el.style.left=(50+50*x/view[0])+'%';
    el.style.top=(50-50*y/view[1])+'%';
  }
  place(previewDock,DOCK[0],DOCK[1]);
  place(previewShip,world.ship.x,world.ship.y);
  previewShip.style.transform='translate(-50%,-50%) rotate('+(-world.ship.angle)+'rad)';
}
function tick([{timestamp},axis]){
  if(lost||document.hidden)return;
  resize();
  const dt=last===null?0:(timestamp-last)/1000;
  last=timestamp;
  if(stage>=18&&world.phase==='playing'){
    if(stage===18) {
      world=update(world,axis,Math.min(dt,.05),false);
      if(dt>0)pad.sampled();
    } else {
      bank=advance(bank,dt,step=>{world=update(world,axis,step,stage>=20&&stage!==23);pad.sampled();});
    }
  }
  const frame=sceneFrame(world,stage,width/height,Number($('stars').value));
  if (coordinatePreview) {
    drawCoordinatePreview(frame.view);
  } else {
    const start=performance.now();
    const stats=renderer.render(frame,{batch:stage<21||$('batch').checked,post:stage>=21&&$('post').checked,preview:stage===25,orbit});
    drawTime+=performance.now()-start;frameTime+=dt*1000;sample++;
    if(sample>=15||!$('metrics').textContent){
      $('metrics').textContent='每帧绘制 '+stats.calls+' 次 · '+(stats.bytes===null?'Three.js 统计':stats.bytes+' B 实例数据')+
        ' · 提交 '+(drawTime/sample).toFixed(2)+' ms · 帧间隔 '+(frameTime/sample).toFixed(1)+' ms';
      sample=0;drawTime=0;frameTime=0;
    }
  }
  const put=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  put('state',stage===17?'静态场景':phases[world.phase]);put('score',world.collected.length+' / 3');
  put('time',String(Math.ceil(world.remaining)));
  put('position','船位 ('+Math.round(world.ship.x)+', '+Math.round(world.ship.y)+')');
}
try{
  if(engine==='three') factory=(await import('./three-renderer.js')).createThree;
  if(stage===19 && !canvas.getContext('webgl2',{alpha:false,antialias:false})){
    coordinatePreview=true;
    $('coordinate-preview').hidden=false;
    $('mode').textContent='第 19 章 · 坐标预览';
    $('metrics').textContent='浏览器未提供 WebGL 2。此预览仍使用每秒 60 步的模拟、同一船速和输入。';
  }else rebuild();
  subscription.add(animationFrames().pipe(withLatestFrom(input)).subscribe(tick));
}catch(error){
  $('state').textContent=error.message;
  $('direction-pad').hidden=true;
  $('pause').disabled=$('restart').disabled=true;
  if(stage===19)$('help').textContent='画布未能启动。下方的手动时钟实验仍可用，点击 +10、+12、+28 ms 可观察飞船坐标。';
  console.error(error);
}
listen(window,'pagehide',e=>{
  if(e.persisted){resetClock();return;}
  subscription.unsubscribe();controls.abort();renderer?.dispose();
});
