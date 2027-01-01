import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, pinParticle, step } from '../src/physics/world.js';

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
