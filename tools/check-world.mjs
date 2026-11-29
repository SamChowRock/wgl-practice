import assert from 'node:assert/strict';
import {newWorld,update,advance,togglePause,ENERGY,DOCK,rocks} from '../game/world.js';
const rest={x:0,y:0};
for(const fps of [30,60,120,144]){
  let w=newWorld(),bank=0;
  for(let i=0;i<fps;i++)bank=advance(bank,1/fps,dt=>w=update(w,{x:1,y:0},dt,false));
  assert.ok(Math.abs(w.ship.x-(-185))<1e-8);
}
let w={...newWorld(),time:1}; // At t=1 none of the three energy positions overlaps a rock.
for(const [x,y] of ENERGY){
  w=update({...w,ship:{x,y,angle:0}},rest,0);
  assert.equal(w.phase,'playing');
}
assert.equal(w.collected.length,3);
w=update({...w,ship:{x:DOCK[0],y:DOCK[1],angle:0}},rest,0);
assert.equal(w.phase,'won');
assert.equal(update(w,rest,1),w);
w=newWorld();
const rock=rocks(0)[0];
assert.equal(update({...w,ship:{...rock,angle:0}},rest,0).phase,'lost');
assert.equal(update({...w,remaining:0.001},rest,1/60).phase,'lost');
const paused=togglePause(w);
assert.equal(update(paused,{x:1,y:0},1),paused);
assert.equal(togglePause(paused).phase,'playing');
assert.equal(newWorld().collected.length,0);
console.log('通过：四种刷新率、三次回收、返港、碰撞、超时、暂停与重开。');

// Each entry is [directionX, directionY, numberOfFixedSteps]. This flight starts
// at the dock and finishes all objectives through ordinary movement.
const {readFileSync} = await import('node:fs');
const route = JSON.parse(readFileSync(new URL('./flight-record.json', import.meta.url), 'utf8'));
let flight = newWorld();
for (const [x,y,steps] of route) {
  for (let i=0; i<steps; i++) flight = update(flight, {x,y}, 1/60);
}
assert.deepEqual(flight.collected,[0,1,2]);
assert.equal(flight.phase,'won');
console.log('通过：从出生点只用方向输入完成回收与返港，模拟耗时 '+flight.time.toFixed(2)+' 秒。');
