import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addParticle, addLink, addRope, step } from '../src/physics/world.js';

const RADIUS = 9;
const LINKS = 15;
const ROPE_LENGTH = LINKS * RADIUS * 2; // neighbouring balls just touch

function createPhoneWorld(options = {}) {
  return createWorld({
    maxParticles: 100, maxLinks: 100, gravityX: 0, gravityY: 1000,
    width: 440, height: 860, radius: RADIUS, bounce: 0.5, iterations: 4, ...options,
  });
}

function ropeLength(world, first) {
  let total = 0;
  for (let i = first; i < first + LINKS; i++) {
    total += Math.hypot(world.x[i + 1] - world.x[i], world.y[i + 1] - world.y[i]);
  }
  return total;
}

test('a rope stays within 10% of its length while it swings and hangs', () => {
  for (const [x, y] of [[220, 100], [20, 100], [420, 300], [150, 400]]) {
    const world = createPhoneWorld();
    const first = addRope(world, x, y, LINKS);
    for (let n = 0; n <= 1200; n++) {
      const change = ropeLength(world, first) / ROPE_LENGTH - 1;
      assert.ok(
        Math.abs(change) <= 0.1,
        `pin ${x},${y} step ${n}: length changed by ${(change * 100).toFixed(1)}%`
      );
      step(world);
    }
    // It ends up hanging below the pin, not lying somewhere else.
    const end = first + LINKS;
    assert.ok(world.y[end] - world.y[first] > ROPE_LENGTH * 0.9, `end is at ${world.y[end]}`);
  }
});

test('a rope added anywhere starts inside the box and stays there', () => {
  for (const [x, y] of [[0, 0], [440, 0], [0, 860], [440, 860], [220, 860], [220, 430]]) {
    const world = createPhoneWorld();
    addRope(world, x, y, LINKS);
    for (let n = 0; n <= 300; n++) {
      for (let i = 0; i < world.count; i++) {
        const px = world.x[i];
        const py = world.y[i];
        assert.ok(
          px >= RADIUS - 0.001 && px <= 440 - RADIUS + 0.001 &&
          py >= RADIUS - 0.001 && py <= 860 - RADIUS + 0.001,
          `tap ${x},${y} step ${n}: particle ${i} is at ${px}, ${py}`
        );
      }
      step(world);
    }
  }
});

test('a rope that does not fit in memory is refused and changes nothing', () => {
  for (const limits of [{ maxParticles: LINKS }, { maxLinks: LINKS - 1 }]) {
    const world = createPhoneWorld(limits);
    assert.equal(addRope(world, 220, 100, LINKS), -1);
    assert.equal(world.count, 0);
    assert.equal(world.linkCount, 0);
  }
});

test('a link is refused when there is no space for it', () => {
  const world = createPhoneWorld({ maxLinks: 1 });
  const a = addParticle(world, 100, 100);
  const b = addParticle(world, 118, 100);
  assert.equal(addLink(world, a, b, 18), 0);
  assert.equal(addLink(world, a, b, 18), -1);
  assert.equal(world.linkCount, 1);
});
