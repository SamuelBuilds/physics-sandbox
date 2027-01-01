import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, step, STEP_SECONDS } from '../src/physics/world.js';

test('after 1 second a particle has fallen about 1/2 * g * t^2', () => {
  const gravity = 1000;
  const world = createWorld({ maxParticles: 1, gravityX: 0, gravityY: gravity });
  const i = addParticle(world, 50, 0);

  const steps = Math.round(1 / STEP_SECONDS);
  for (let n = 0; n < steps; n++) step(world);

  const expected = 0.5 * gravity * 1 * 1; // 500 units
  assert.ok(Number.isFinite(world.y[i]), `y is not finite: ${world.y[i]}`);
  assert.ok(
    Math.abs(world.y[i] - expected) <= expected * 0.02,
    `expected about ${expected}, got ${world.y[i]}`
  );
  assert.ok(Math.abs(world.x[i] - 50) < 0.001, `drifted sideways to ${world.x[i]}`);
});
