// Units: 1 unit = 1 CSS pixel, y points down, time is in seconds.
export const STEP_SECONDS = 1 / 60;

export function createWorld({ maxParticles, gravityX, gravityY }) {
  return {
    count: 0,
    gravityX,
    gravityY,
    x: new Float32Array(maxParticles),
    y: new Float32Array(maxParticles),
    // Where each particle was one step ago. The gap to x/y is its speed.
    prevX: new Float32Array(maxParticles),
    prevY: new Float32Array(maxParticles),
  };
}

// Adds a particle at rest and returns its index.
export function addParticle(world, x, y) {
  const i = world.count++;
  world.x[i] = world.prevX[i] = x;
  world.y[i] = world.prevY[i] = y;
  return i;
}

// Moves every particle forward by one fixed step (Verlet integration):
// repeat the last movement, then add a little for gravity.
export function step(world) {
  const { count, x, y, prevX, prevY } = world;
  const pullX = world.gravityX * STEP_SECONDS * STEP_SECONDS;
  const pullY = world.gravityY * STEP_SECONDS * STEP_SECONDS;

  for (let i = 0; i < count; i++) {
    const oldX = x[i];
    const oldY = y[i];
    x[i] = oldX + (oldX - prevX[i]) + pullX;
    y[i] = oldY + (oldY - prevY[i]) + pullY;
    prevX[i] = oldX;
    prevY[i] = oldY;
  }
}
