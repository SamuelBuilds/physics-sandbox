import { createWorld, addParticle, step, STEP_SECONDS } from '../physics/world.js';
import { createClock, stepsForFrame } from '../physics/clock.js';
import { createRenderer } from './renderer.js';
import { createStats } from './stats.js';
import { loadDebugConsole } from './debug.js';

const MAX_PARTICLES = 1;
const RADIUS = 14;
const GRAVITY = 1000;
const MAX_STEPS_PER_FRAME = 5;

loadDebugConsole();

const canvas = document.getElementById('stage');
const stats = createStats();
const renderer = createRenderer(canvas, { maxParticles: MAX_PARTICLES, radius: RADIUS });
const clock = createClock({ stepSeconds: STEP_SECONDS, maxStepsPerFrame: MAX_STEPS_PER_FRAME });

let world;
let frameRequest = 0;
let lastTime = null;

function dropFromTop(x) {
  world = createWorld({ maxParticles: MAX_PARTICLES, gravityX: 0, gravityY: GRAVITY });
  addParticle(world, x, RADIUS);
}

function frame(now) {
  const frameMs = lastTime === null ? 0 : now - lastTime;
  lastTime = now;

  const physicsStart = performance.now();
  const steps = stepsForFrame(clock, frameMs / 1000);
  for (let n = 0; n < steps; n++) step(world);

  const drawStart = performance.now();
  // Draw between the last two steps, so motion stays smooth at any refresh rate.
  const blend = Math.min(1, Math.max(0, clock.leftover / STEP_SECONDS));
  renderer.draw(world, blend);
  const drawEnd = performance.now();

  if (frameMs > 0) {
    stats.record(frameMs, drawStart - physicsStart, drawEnd - drawStart, world.count);
  }
  frameRequest = requestAnimationFrame(frame);
}

function resume() {
  if (frameRequest || document.hidden) return;
  lastTime = null; // time spent hidden does not count
  frameRequest = requestAnimationFrame(frame);
}

function pause() {
  cancelAnimationFrame(frameRequest);
  frameRequest = 0;
}

function fitToScreen() {
  renderer.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.isPrimary) dropFromTop(event.offsetX);
});
document.addEventListener('gesturestart', (event) => event.preventDefault()); // Safari pinch zoom
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
new ResizeObserver(fitToScreen).observe(canvas);

fitToScreen();
dropFromTop(canvas.clientWidth / 2);
resume();
