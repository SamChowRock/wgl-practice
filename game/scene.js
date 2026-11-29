import {DOCK, ENERGY, rocks} from './world.js';

// Each shape uses triangles. The same local coordinates feed both renderers.
function fan(points) {
  return points.flatMap((p,i) => [0,0,...p,...points[(i + 1) % points.length]]);
}
function ring(segments, inner) {
  const points = [];
  for (let i=0; i<segments; i++) {
    const a = 2*Math.PI*i/segments, b = 2*Math.PI*(i+1)/segments;
    const p=[Math.cos(a),Math.sin(a)], q=[Math.cos(b),Math.sin(b)];
    const u=p.map(n=>n*inner), v=q.map(n=>n*inner);
    points.push(...p,...q,...v,...p,...v,...u);
  }
  return points;
}
export const shapes = {
  star: [-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1],
  dock: ring(48,0.89),
  energy: fan([[0,1],[0.65,0],[0,-1],[-0.65,0]]),
  rock: fan([[1,0],[0.6,0.83],[-0.15,0.94],[-0.92,0.48],[-0.67,-0.72],[0.23,-1]]),
  ship: [1.3,0, -0.85,0.64, -0.5,0, 1.3,0, -0.5,0, -0.85,-0.64],
  flame: fan([[0,1],[1,0],[0,-1],[-1,0]])
};
const color = {
  ship:[0.47,1,0.93], dock:[0.17,0.72,0.69], energy:[1,0.79,0.28],
  rock:[0.91,0.42,0.40], flame:[0.48,0.8,1]
};
function item(x,y,size,angle,rgb,alpha=1) {return {x,y,size,angle,rgb,alpha};}
const stars = Array.from({length:1000}, (_,i) => {
  const noise = (seed) => {const n = Math.sin(seed)*43758.5453; return n - Math.floor(n);};
  const light = 0.22 + noise(i+314)*0.56;
  return item(noise(i+1)*1100-550,noise(i+173)*680-340,0.45+noise(i+77),
    0,[0.64*light,0.82*light,light]);
});
export function sceneFrame(world, stage, aspect, count=400) {
  // Extend the vertical view on narrow canvases; preserve world-unit aspect ratio.
  const halfX = Math.max(300, 178 * aspect);
  const halfY = halfX/aspect;
  const follow = stage >= 21;
  const cameraX = follow ? Math.max(-145,Math.min(145,world.ship.x)) : 0;
  const view = [follow ? halfX : Math.max(450, 200*aspect), follow ? halfY : Math.max(450/aspect,200)];
  const groups = [
    ['star',stars.slice(0,stage >=21 ? count : 75)],
    ['dock',[item(...DOCK,30,0,color.dock),item(...DOCK,22,0,color.dock)]],
    ['energy',ENERGY.flatMap(([x,y],i)=>world.collected.includes(i) ? [] : [item(x,y,12,0,color.energy)])]
  ];
  if (stage >= 20) groups.push(['rock',rocks(world.time).map(r=>item(r.x,r.y,r.radius,world.time*0.22,color.rock))]);
  if (stage >= 21) groups.push(['flame',world.trail.map(p=>{
    const life = Math.max(0,1-(world.time-p.born)/0.36);
    return item(p.x,p.y,life*4+1,0,color.flame,life*0.55);
  })]);
  groups.push(['ship',[item(world.ship.x,world.ship.y,13,world.ship.angle,color.ship)]]);
  if (stage === 23) return {groups:groups.slice(-1),cameraX,view,gray:0};
  return {groups,cameraX,view,gray:stage>=21 && world.phase==='paused' ? 0.86 : 0};
}
export const clearRGB=[0.025,0.048,0.086];
