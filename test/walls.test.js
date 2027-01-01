import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, step } from '../src/physics/world.js';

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
