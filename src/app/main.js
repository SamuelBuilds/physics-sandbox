import { createWorld, addParticle, addRope, resizeBox, step, STEP_SECONDS } from '../physics/world.js';
import { createClock, stepsForFrame } from '../physics/clock.js';
import { createRenderer } from './renderer.js';
import { createStats } from './stats.js';
import { createToolPicker } from './tools.js';
import { loadDebugConsole } from './debug.js';

const MAX_PARTICLES = 500;
const MAX_LINKS = 500;
const ITERATIONS = 4; // more = stiffer ropes, but slower
const ROPE_LINKS = 15;
const RADIUS = 9;
const GRAVITY = 1000;
const BOUNCE = 0.5;
const MAX_STEPS_PER_FRAME = 5;

loadDebugConsole();

const canvas = document.getElementById('stage');
const stats = createStats();
const currentTool = createToolPicker();
const renderer = createRenderer(canvas, { maxParticles: MAX_PARTICLES });
const clock = createClock({ stepSeconds: STEP_SECONDS, maxStepsPerFrame: MAX_STEPS_PER_FRAME });

const world = createWorld({
  maxParticles: MAX_PARTICLES,
  gravityX: 0,
  gravityY: GRAVITY,
  width: canvas.clientWidth,
  height: canvas.clientHeight,
  radius: RADIUS,
  bounce: BOUNCE,
  maxLinks: MAX_LINKS,
  iterations: ITERATIONS,
  collisions: true,
});

let frameRequest = 0;
let lastTime = null;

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
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return; // not laid out yet
  renderer.resize(width, height, window.devicePixelRatio || 1);
  resizeBox(world, width, height);
}

canvas.addEventListener('pointerdown', (event) => {
  if (currentTool() === 'rope') addRope(world, event.offsetX, event.offsetY, ROPE_LINKS);
  else addParticle(world, event.offsetX, event.offsetY);
});
document.addEventListener('gesturestart', (event) => event.preventDefault()); // Safari pinch zoom
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
new ResizeObserver(fitToScreen).observe(canvas);

fitToScreen();
addParticle(world, canvas.clientWidth / 2, RADIUS);
resume();
