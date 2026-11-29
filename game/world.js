// World units. A 60 Hz simulation step is independent of display refresh rate.
export const STEP = 1 / 60;
export const ENERGY = [[-170, 90], [20, -115], [205, 95]];
export const DOCK = [-320, -25];
export const SPEED = 135;
export const LIMIT = [420, 190];

export function newWorld() {
  return {
    ship: {x: DOCK[0], y: DOCK[1], angle: 0},
    time: 0, remaining: 65, phase: 'playing', collected: [], trail: []
  };
}

export function rocks(time) {
  return Array.from({length: 12}, (_, i) => ({
    x: -241 + i * 54,
    y: Math.sin(i * 2.3 + time * 0.65) * 126,
    radius: 8 + i % 4
  }));
}

function clamp(value, limit) {
  return Math.max(-limit, Math.min(limit, value));
}

export function update(world, input, dt, rules = true) {
  if (world.phase !== 'playing') return world;
  const length = Math.hypot(input.x, input.y);
  const dx = length ? input.x / length : 0;
  const dy = length ? input.y / length : 0;
  const ship = {
    x: clamp(world.ship.x + dx * SPEED * dt, LIMIT[0]),
    y: clamp(world.ship.y + dy * SPEED * dt, LIMIT[1]),
    angle: length ? Math.atan2(dy, dx) : world.ship.angle
  };
  const time = world.time + dt;
  const remaining = rules ? Math.max(0, world.remaining - dt) : world.remaining;
  const collected = world.collected.slice();
  const touches = (x, y, r) => Math.hypot(ship.x - x, ship.y - y) <= r;
  let phase = 'playing';
  if (rules) {
    ENERGY.forEach(([x,y], id) => {
      if (!collected.includes(id) && touches(x,y,22)) collected.push(id);
    });
    if (!remaining || rocks(time).some(r => touches(r.x,r.y,r.radius + 6))) phase = 'lost';
    else if (collected.length === ENERGY.length && touches(...DOCK,30)) phase = 'won';
  }
  const trail = world.trail.filter(p => time - p.born < 0.36);
  if (length) trail.push({x: ship.x - dx * 12, y: ship.y - dy * 12, born: time});
  return {ship,time,remaining,phase,collected,trail};
}

export function togglePause(world) {
  if (world.phase === 'playing') return {...world, phase:'paused'};
  if (world.phase === 'paused') return {...world, phase:'playing'};
  return world;
}

// Drop excess elapsed time after a long stall. Keep the fractional step between frames.
export function advance(bank, elapsed, step) {
  bank += Math.min(Math.max(0, elapsed), 0.1);
  while (bank + 1e-10 >= STEP) {
    step(STEP);
    bank -= STEP;
  }
  return Math.max(0, bank);
}
