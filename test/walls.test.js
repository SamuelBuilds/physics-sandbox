import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, resizeBox, step } from '../src/physics/world.js';

const RADIUS = 10;
const TOLERANCE = 0.001;

function createBox(options = {}) {
  return createWorld({
    maxParticles: 100, gravityX: 0, gravityY: 1000,
    width: 400, height: 800, radius: RADIUS, ...options,
  });
}

// The whole ball must be inside, not just its centre.
function assertInside(world, when) {
  for (let i = 0; i < world.count; i++) {
    const x = world.x[i];
    const y = world.y[i];
    const inside =
      x >= RADIUS - TOLERANCE && x <= world.width - RADIUS + TOLERANCE &&
      y >= RADIUS - TOLERANCE && y <= world.height - RADIUS + TOLERANCE;
    assert.ok(inside, `${when}: particle ${i} is at ${x}, ${y}`); // also fails for NaN
  }
}

test('a particle never leaves the box, even at high speed', () => {
  const world = createBox();
  for (const speed of [100, 10_000, 1_000_000]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      addParticle(world, 200, 400, dx * speed, dy * speed);
    }
  }
  for (let n = 1; n <= 300; n++) {
    step(world);
    assertInside(world, `step ${n}`);
  }
});

test('shrinking the box keeps every particle inside, without flinging it', () => {
  const world = createBox({ gravityY: 0 });
  for (const [x, y] of [[10, 10], [390, 10], [10, 790], [390, 790], [200, 400]]) {
    addParticle(world, x, y);
  }
  resizeBox(world, 300, 200);
  assertInside(world, 'right after shrinking');
  const before = Array.from(world.x).concat(Array.from(world.y));
  for (let n = 1; n <= 60; n++) step(world);
  assertInside(world, 'one second later');
  const after = Array.from(world.x).concat(Array.from(world.y));
  after.forEach((value, k) => {
    assert.ok(Math.abs(value - before[k]) < 0.01, `a resting ball moved from ${before[k]} to ${value}`);
  });
});

test('a box smaller than a ball holds the ball at its centre', () => {
  const world = createBox();
  addParticle(world, 200, 400);
  resizeBox(world, 12, 8);
  step(world);
  assert.ok(Math.abs(world.x[0] - 6) < 0.01, `x is ${world.x[0]}`);
  assert.ok(Math.abs(world.y[0] - 4) < 0.01, `y is ${world.y[0]}`);
});

test('a ball bounces back with the chosen share of its speed', () => {
  const world = createBox({ gravityY: 0, bounce: 0.5 });
  addParticle(world, 200, 400, 600, 0); // right
  addParticle(world, 200, 400, 0, -600); // up
  for (let n = 1; n <= 60; n++) step(world);
  const x = world.x[0];
  const y = world.y[1];
  step(world);
  const speedX = (world.x[0] - x) * 60;
  const speedY = (world.y[1] - y) * 60;
  assert.ok(Math.abs(speedX + 300) < 1, `expected about -300 sideways, got ${speedX}`);
  assert.ok(Math.abs(speedY - 300) < 1, `expected about 300 down, got ${speedY}`);
});

test('a bouncing ball comes to rest on the floor', () => {
  const world = createBox({ bounce: 0.5 });
  addParticle(world, 200, 400);
  for (let n = 1; n <= 300; n++) step(world);
  for (let n = 1; n <= 60; n++) {
    step(world);
    const gap = world.height - RADIUS - world.y[0];
    assert.ok(Math.abs(gap) < 0.01, `still ${gap} above the floor after 5 seconds`);
  }
});

test('adding to a full world is refused and changes nothing', () => {
  const world = createBox({ maxParticles: 1 });
  assert.equal(addParticle(world, 200, 400), 0);
  assert.equal(addParticle(world, 100, 100), -1);
  assert.equal(world.count, 1);
  assert.ok(Math.abs(world.x[0] - 200) < 0.001, `first ball moved to ${world.x[0]}`);
});

test('a world without a size has no walls in any direction', () => {
  const world = createWorld({ maxParticles: 4, gravityX: 0, gravityY: 0, radius: RADIUS });
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of directions) addParticle(world, 0, 0, dx * 600, dy * 600);
  for (let n = 0; n < 60; n++) step(world);
  directions.forEach(([dx, dy], i) => {
    const x = world.x[i];
    const y = world.y[i];
    assert.ok(Math.abs(x - dx * 600) < 1 && Math.abs(y - dy * 600) < 1, `ball ${i} ended at ${x}, ${y}`);
  });
});
