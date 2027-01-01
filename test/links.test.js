import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, addLink, step } from '../src/physics/world.js';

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
