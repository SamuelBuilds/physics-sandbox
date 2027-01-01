import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, addLink, pinParticle, step } from '../src/physics/world.js';

function createOpenWorld(options = {}) {
  return createWorld({ maxParticles: 100, maxLinks: 100, gravityX: 0, gravityY: 0, ...options });
}

function distance(world, a, b) {
  return Math.hypot(world.x[a] - world.x[b], world.y[a] - world.y[b]);
}

test('a stretched or squashed link returns to its rest length', () => {
  for (const start of [150, 60]) {
    const world = createOpenWorld();
    const a = addParticle(world, 0, 0);
    const b = addParticle(world, start * 0.6, start * 0.8);
    addLink(world, a, b, 100);
    for (let n = 0; n < 60; n++) step(world);
    const d = distance(world, a, b);
    assert.ok(Math.abs(d - 100) < 1, `started at ${start}, expected about 100, got ${d}`);
  }
});

test('a pinned particle never moves, and its link still returns to length', () => {
  // The pin sits closer to the top wall than the ball radius, so walls could push it too.
  const world = createOpenWorld({ gravityY: 1000, width: 400, height: 800, radius: 10 });
  const pin = addParticle(world, 200, 5, 300, 300); // moving when it gets pinned
  const ball = addParticle(world, 350, 5);
  addLink(world, pin, ball, 100);
  pinParticle(world, pin);
  for (let n = 1; n <= 300; n++) {
    step(world);
    assert.ok(
      Math.abs(world.x[pin] - 200) < 0.001 && Math.abs(world.y[pin] - 5) < 0.001,
      `step ${n}: pin moved to ${world.x[pin]}, ${world.y[pin]}`
    );
  }
  const d = distance(world, pin, ball);
  assert.ok(Math.abs(d - 100) < 1, `expected about 100, got ${d}`);
});

test('two linked particles in the same spot separate without NaN', () => {
  const world = createOpenWorld();
  const a = addParticle(world, 50, 50);
  const b = addParticle(world, 50, 50);
  addLink(world, a, b, 20);
  for (let n = 0; n < 60; n++) step(world);
  const d = distance(world, a, b);
  assert.ok(Math.abs(d - 20) < 1, `expected about 20, got ${d}`);
});
