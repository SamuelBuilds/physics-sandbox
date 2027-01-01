import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, addRope, resizeBox, step } from '../src/physics/world.js';

const RADIUS = 9;
const TOUCHING = RADIUS * 2;
const LINKS = 15;

function createPhoneWorld() {
  return createWorld({
    maxParticles: 500, maxLinks: 100, gravityX: 0, gravityY: 1000, width: 440, height: 860,
    radius: RADIUS, bounce: 0.5, iterations: 4, collisions: true,
  });
}

function distance(world, a, b) {
  return Math.hypot(world.x[a] - world.x[b], world.y[a] - world.y[b]);
}

test('a pile keeps its shape through a rotation and is not flung', () => {
  const world = createPhoneWorld();
  for (let i = 0; i < 160; i++) addParticle(world, 20 + (i % 20) * 21, 400 + Math.floor(i / 20) * 20);
  for (let n = 0; n < 300; n++) step(world);

  resizeBox(world, 860, 440);
  let fastest = 0;
  for (let n = 0; n < 300; n++) {
    const x = world.x.slice();
    const y = world.y.slice();
    step(world);
    for (let i = 0; i < world.count; i++) {
      fastest = Math.max(fastest, Math.hypot(world.x[i] - x[i], world.y[i] - y[i]) * 60);
    }
  }
  let deepest = 0;
  for (let a = 0; a < world.count; a++) {
    for (let b = a + 1; b < world.count; b++) deepest = Math.max(deepest, TOUCHING - distance(world, a, b));
  }
  assert.ok(deepest < TOUCHING * 0.2, `two balls overlap by ${deepest.toFixed(1)} of ${TOUCHING}`);
  // A fall down the whole screen reaches about 940 units per second.
  assert.ok(fastest < 1000, `a ball was flung at ${fastest.toFixed(0)} units per second`);
});

test('rotating there and back returns a pin to its place and keeps the rope whole', () => {
  const world = createPhoneWorld();
  const pin = addRope(world, 300, 700, LINKS);
  for (let n = 0; n < 300; n++) step(world);
  for (const [width, height] of [[860, 440], [440, 860]]) {
    resizeBox(world, width, height);
    for (let n = 0; n < 300; n++) {
      step(world);
      let length = 0;
      for (let i = pin; i < pin + LINKS; i++) length += distance(world, i, i + 1);
      const change = length / (LINKS * TOUCHING) - 1;
      assert.ok(n < 60 || Math.abs(change) <= 0.1, `step ${n}: length changed by ${(change * 100).toFixed(1)}%`);
    }
  }
  assert.ok(
    Math.abs(world.x[pin] - 300) < 0.1 && Math.abs(world.y[pin] - 700) < 0.1,
    `pin came back to ${world.x[pin]}, ${world.y[pin]}`
  );
});
