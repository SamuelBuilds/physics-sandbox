import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, step, STEP_SECONDS } from '../src/physics/world.js';
import { createClock, stepsForFrame } from '../src/physics/clock.js';

// Plays one second of frames and returns how far a particle fell.
function fallForOneSecond(fps) {
  const world = createWorld({ maxParticles: 1, gravityX: 0, gravityY: 1000 });
  const i = addParticle(world, 0, 0);
  const clock = createClock({ stepSeconds: STEP_SECONDS, maxStepsPerFrame: 5 });
  for (let frame = 0; frame < fps; frame++) {
    const steps = stepsForFrame(clock, 1 / fps);
    for (let n = 0; n < steps; n++) step(world);
  }
  return world.y[i];
}

test('one second looks the same at 30, 60 and 120 fps', () => {
  const at60 = fallForOneSecond(60);
  for (const fps of [30, 120]) {
    const y = fallForOneSecond(fps);
    assert.ok(Math.abs(y - at60) < 0.01, `${fps} fps fell ${y}, 60 fps fell ${at60}`);
  }
});

test('one very slow frame runs a capped number of steps and drops the backlog', () => {
  const clock = createClock({ stepSeconds: STEP_SECONDS, maxStepsPerFrame: 5 });
  assert.equal(stepsForFrame(clock, 10), 5);
  const next = stepsForFrame(clock, STEP_SECONDS);
  assert.ok(next <= 2, `backlog carried over: next frame ran ${next} steps`);
});

test('invalid frame times run no steps and do not break later frames', () => {
  for (const bad of [NaN, Infinity, -Infinity, -1, undefined]) {
    const clock = createClock({ stepSeconds: STEP_SECONDS, maxStepsPerFrame: 5 });
    assert.equal(stepsForFrame(clock, bad), 0, `steps for a frame time of ${bad}`);
    assert.equal(stepsForFrame(clock, STEP_SECONDS), 1, `next frame after ${bad}`);
  }
});
