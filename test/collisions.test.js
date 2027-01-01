import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, addRope, pinParticle, step } from '../src/physics/world.js';

const RADIUS = 9;
const TOUCHING = RADIUS * 2;

function createBallWorld(options = {}) {
  return createWorld({
    maxParticles: 500, gravityX: 0, gravityY: 0, radius: RADIUS, collisions: true, ...options,
  });
}

function distance(world, a, b) {
  return Math.hypot(world.x[a] - world.x[b], world.y[a] - world.y[b]);
}

test('two overlapping balls end up apart, pushed equally', () => {
  const world = createBallWorld();
  const a = addParticle(world, 100, 100);
  const b = addParticle(world, 106, 108); // 10 apart, but they need 18
  for (let n = 0; n < 60; n++) step(world);
  const d = distance(world, a, b);
  assert.ok(d >= TOUCHING - 0.01, `expected at least ${TOUCHING} apart, got ${d}`);
  const middleX = (world.x[a] + world.x[b]) / 2;
  const middleY = (world.y[a] + world.y[b]) / 2;
  assert.ok(
    Math.abs(middleX - 103) < 0.01 && Math.abs(middleY - 104) < 0.01,
    `their middle moved to ${middleX}, ${middleY}`
  );
});

test('balls in exactly the same spot separate without NaN', () => {
  const world = createBallWorld();
  for (let i = 0; i < 4; i++) addParticle(world, 100, 100);
  for (let n = 0; n < 120; n++) step(world);
  for (let i = 0; i < 4; i++) {
    assert.ok(Number.isFinite(world.x[i]) && Number.isFinite(world.y[i]), `ball ${i} is not finite`);
    for (let j = i + 1; j < 4; j++) {
      const d = distance(world, i, j);
      assert.ok(d >= TOUCHING - 0.01, `balls ${i} and ${j} are ${d} apart`);
    }
  }
});

test('a pinned ball is not pushed; the other ball does all the moving', () => {
  const world = createBallWorld();
  const pin = addParticle(world, 100, 100);
  const ball = addParticle(world, 110, 100);
  pinParticle(world, pin);
  for (let n = 0; n < 60; n++) step(world);
  assert.ok(Math.abs(world.x[pin] - 100) < 0.001, `pin moved to ${world.x[pin]}`);
  const d = distance(world, pin, ball);
  assert.ok(d >= TOUCHING - 0.01, `expected at least ${TOUCHING} apart, got ${d}`);
});

// Repeatable "random" numbers from 0 to 1, so every run is the same.
function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

test('a pile of 300 balls settles without squashing or jittering', () => {
  const width = 440;
  const height = 860;
  const world = createBallWorld({ gravityY: 1000, width, height, bounce: 0.5, iterations: 4 });
  const random = createRandom(1);
  for (let i = 0; i < 300; i++) {
    addParticle(world, RADIUS + random() * (width - TOUCHING), RADIUS + random() * (height - TOUCHING));
  }
  for (let n = 0; n < 600; n++) step(world); // 10 seconds

  let deepest = 0;
  for (let a = 0; a < 300; a++) {
    for (let b = a + 1; b < 300; b++) deepest = Math.max(deepest, TOUCHING - distance(world, a, b));
  }
  assert.ok(deepest < TOUCHING * 0.2, `two balls overlap by ${deepest.toFixed(1)} of ${TOUCHING}`);

  const beforeX = world.x.slice();
  const beforeY = world.y.slice();
  for (let n = 0; n < 60; n++) step(world);
  for (let i = 0; i < 300; i++) {
    const moved = Math.hypot(world.x[i] - beforeX[i], world.y[i] - beforeY[i]);
    assert.ok(moved < 1, `ball ${i} still moved ${moved.toFixed(2)} in one second`);
    assert.ok(
      world.x[i] >= RADIUS - 0.001 && world.x[i] <= width - RADIUS + 0.001 &&
      world.y[i] >= RADIUS - 0.001 && world.y[i] <= height - RADIUS + 0.001,
      `ball ${i} left the box: ${world.x[i]}, ${world.y[i]}`
    );
  }
});

test('a rope stays within 10% of its length when its balls collide', () => {
  const links = 15;
  const world = createBallWorld({ gravityY: 1000, width: 440, height: 860, bounce: 0.5, maxLinks: links });
  const first = addRope(world, 220, 100, links);
  for (let n = 0; n < 1200; n++) {
    step(world);
    let length = 0;
    for (let i = first; i < first + links; i++) length += distance(world, i, i + 1);
    const change = length / (links * TOUCHING) - 1;
    assert.ok(Math.abs(change) <= 0.1, `step ${n}: length changed by ${(change * 100).toFixed(1)}%`);
  }
});
