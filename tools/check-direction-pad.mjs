// The simulation may receive several UI events before it can execute one step.
import assert from 'node:assert/strict';
import {bindDirectionPad} from '../game/direction-pad.js';

const events = [];
const buttons = ['up','down','left','right'].map(direction => ({
  dataset: {direction}, listeners: new Map(),
  setAttribute(name, value) { this[name] = value; },
  setPointerCapture() {}
}));
const pad = bindDirectionPad({querySelectorAll: () => buttons},
  (button, type, callback) => button.listeners.set(type,callback),
  event => events.push(event), () => true);
const [up,,,right] = buttons;
function fire(button, type, pointerId) {
  button.listeners.get(type)({button:0, pointerId, preventDefault() {}});
}

fire(right,'pointerdown',1);
fire(right,'pointerup',1);
fire(right,'lostpointercapture',1);
assert.deepEqual(events.map(e=>e.on),[true]);
pad.sampled();
assert.deepEqual(events.map(e=>e.on),[true,false]);
assert.equal(right['aria-pressed'],'false');

events.length=0;
fire(right,'pointerdown',2);
fire(up,'pointerdown',3);
pad.sampled();
fire(right,'pointerup',2);
assert.equal(up['aria-pressed'],'true');
fire(up,'pointercancel',3);
assert.deepEqual(events.map(e=>[e.code,e.on]),[
  ['pad-2',true],['pad-3',true],['pad-2',false],['pad-3',false]
]);
fire(up,'pointerdown',4);
pad.clear();
assert.equal(up['aria-pressed'],'false');
console.log('通过：短点保留至模拟步、两指独立释放、取消与清理。');
