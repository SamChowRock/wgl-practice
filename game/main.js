import {newWorld, update, advance, togglePause} from './world.js';
import {sceneFrame} from './scene.js';
import {createNative} from './native.js';

const {fromEvent,merge,scan,map,startWith,filter,withLatestFrom,animationFrames,Subscription}=window.rxjs;
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const stage=Math.max(17, Math.min(25, Number(params.get('chapter')) || 25));
const engine=params.get('engine')==='native' ? 'native' : params.get('engine')==='three'||stage>=23 ? 'three' : 'native';
const canvas=$('sky'), subscription=new Subscription();
const controls=new AbortController();
let world=newWorld(), bank=0, last=null, lost=false, renderer, width=0, height=0;
let orbit=Number($('orbit').value);
const listen=(element,type,handler)=>element.addEventListener(type,handler,{signal:controls.signal});
function resetClock(){last=null;bank=0;}
function fresh(){world=newWorld();resetClock();}
function pause(){world=togglePause(world);resetClock();}
$('mode').textContent='第 '+stage+' 章 · '+(engine==='three'?'Three.js':'WebGL 2');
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
const edges=merge(
  down.pipe(filter(e=>Boolean(names[e.code])),map(e=>{e.preventDefault();return {code:e.code,on:true};})),
  up.pipe(filter(e=>Boolean(names[e.code])),map(e=>({code:e.code,on:false}))),
  fromEvent(window,'blur').pipe(map(()=>null)),
  fromEvent(document,'visibilitychange').pipe(filter(()=>document.hidden),map(()=>null))
);
const input=edges.pipe(scan((held,edge)=>{
  if(!edge)return new Set();
  const next=new Set(held);
  if(edge.on)next.add(edge.code);else next.delete(edge.code);
  return next;
},new Set()),startWith(new Set()),map(held=>{
  const has=direction=>Array.from(held).some(code=>names[code]===direction);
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
  e.preventDefault();lost=true;resetClock();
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
  if(w!==width||h!==height){renderer.resize(w,h);width=w;height=h;}
}
const phases={playing:'航行中',paused:'已暂停',won:'已返港 · 任务完成',lost:'任务结束 · 按 R 重开'};
let sample=0, drawTime=0, frameTime=0;
function tick([{timestamp},axis]){
  if(lost||document.hidden)return;
  resize();
  const dt=last===null?0:(timestamp-last)/1000;
  last=timestamp;
  if(stage>=18&&world.phase==='playing'){
    if(stage===18) world=update(world,axis,Math.min(dt,.05),false);
    else bank=advance(bank,dt,step=>{world=update(world,axis,step,stage>=20&&stage!==23);});
  }
  const frame=sceneFrame(world,stage,width/height,Number($('stars').value));
  const start=performance.now();
  const stats=renderer.render(frame,{batch:stage<21||$('batch').checked,post:stage>=21&&$('post').checked,preview:stage===25,orbit});
  drawTime+=performance.now()-start;frameTime+=dt*1000;sample++;
  if(sample>=15||!$('metrics').textContent){
    $('metrics').textContent='每帧绘制 '+stats.calls+' 次 · '+(stats.bytes===null?'Three.js 统计':stats.bytes+' B 实例数据')+
      ' · 提交 '+(drawTime/sample).toFixed(2)+' ms · 帧间隔 '+(frameTime/sample).toFixed(1)+' ms';
    sample=0;drawTime=0;frameTime=0;
  }
  const put=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  put('state',stage===17?'静态场景':phases[world.phase]);put('score',world.collected.length+' / 3');
  put('time',String(Math.ceil(world.remaining)));
  put('position','船位 ('+Math.round(world.ship.x)+', '+Math.round(world.ship.y)+')');
}
try{
  if(engine==='three') factory=(await import('./three-renderer.js')).createThree;
  rebuild();subscription.add(animationFrames().pipe(withLatestFrom(input)).subscribe(tick));
}catch(error){$('state').textContent=error.message;console.error(error);}
listen(window,'pagehide',e=>{
  if(e.persisted){resetClock();return;}
  subscription.unsubscribe();controls.abort();renderer?.dispose();
});
