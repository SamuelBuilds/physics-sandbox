// Units: 1 unit = 1 CSS pixel, y points down, time is in seconds.
export const STEP_SECONDS = 1 / 60;

// The box runs from 0,0 to width,height. Without a size it has no walls.
export function createWorld({
  maxParticles,
  gravityX,
  gravityY,
  width = Infinity,
  height = Infinity,
  radius = 0,
  bounce = 0, // share of speed kept after hitting a wall, 0 to 1
  maxLinks = 0,
  iterations = 4, // how many times per step the links are corrected
}) {
  return {
    count: 0,
    gravityX,
    gravityY,
    width,
    height,
    radius,
    bounce,
    x: new Float32Array(maxParticles),
    y: new Float32Array(maxParticles),
    // Where each particle was one step ago. The gap to x/y is its speed.
    prevX: new Float32Array(maxParticles),
    prevY: new Float32Array(maxParticles),
    pinned: new Uint8Array(maxParticles), // 1 = held still
    iterations,
    linkCount: 0,
    // Link k joins particles linkEnds[2k] and linkEnds[2k + 1].
    linkEnds: new Uint32Array(maxLinks * 2),
    linkLength: new Float32Array(maxLinks),
  };
}

// Adds a particle and returns its index, or -1 if the world is full.
// Speed is in units per second.
export function addParticle(world, x, y, speedX = 0, speedY = 0) {
  if (world.count >= world.x.length) return -1;
  const i = world.count++;
  world.x[i] = x;
  world.y[i] = y;
  world.prevX[i] = x - speedX * STEP_SECONDS;
  world.prevY[i] = y - speedY * STEP_SECONDS;
  return i;
}

// Holds a particle exactly where it is.
export function pinParticle(world, i) {
  world.pinned[i] = 1;
  world.prevX[i] = world.x[i];
  world.prevY[i] = world.y[i];
}

// Joins two particles with a link that tries to keep this length.
export function addLink(world, a, b, length) {
  const k = world.linkCount++;
  world.linkEnds[2 * k] = a;
  world.linkEnds[2 * k + 1] = b;
  world.linkLength[k] = length;
  return k;
}

// Moves every particle forward by one fixed step (Verlet integration):
// repeat the last movement, then add a little for gravity.
export function step(world) {
  const { count, x, y, prevX, prevY, pinned } = world;
  const pullX = world.gravityX * STEP_SECONDS * STEP_SECONDS;
  const pullY = world.gravityY * STEP_SECONDS * STEP_SECONDS;

  for (let i = 0; i < count; i++) {
    if (pinned[i]) continue;
    const oldX = x[i];
    const oldY = y[i];
    x[i] = oldX + (oldX - prevX[i]) + pullX;
    y[i] = oldY + (oldY - prevY[i]) + pullY;
    prevX[i] = oldX;
    prevY[i] = oldY;
  }
  for (let n = 0; n < world.iterations; n++) pullLinks(world);
  hitWalls(x, prevX, pinned, count, world.radius, world.width, world.bounce);
  hitWalls(y, prevY, pinned, count, world.radius, world.height, world.bounce);
}

// Moves both ends of each link halfway towards the correct distance.
// If one end is pinned, the other end does all the moving.
// Fixing one link disturbs its neighbours, so this runs several times per step.
function pullLinks(world) {
  const { linkCount, linkEnds, linkLength, x, y, pinned } = world;
  for (let k = 0; k < linkCount; k++) {
    const a = linkEnds[2 * k];
    const b = linkEnds[2 * k + 1];
    const freeA = 1 - pinned[a];
    const freeB = 1 - pinned[b];
    if (freeA + freeB === 0) continue;
    let dx = x[b] - x[a];
    const dy = y[b] - y[a];
    let distance = Math.sqrt(dx * dx + dy * dy);
    if (distance === 0) {
      // Same spot, so there is no direction to push in. Pick sideways.
      dx = distance = 1e-6;
    }
    const share = (distance - linkLength[k]) / distance / (freeA + freeB);
    x[a] += dx * share * freeA;
    y[a] += dy * share * freeA;
    x[b] -= dx * share * freeB;
    y[b] -= dy * share * freeB;
  }
}

// Handles one direction (x or y) at a time.
function hitWalls(position, previous, pinned, count, radius, size, bounce) {
  const min = nearWall(radius, size);
  const max = size - min;
  for (let i = 0; i < count; i++) {
    const wall = Math.min(max, Math.max(min, position[i]));
    if (wall === position[i] || pinned[i]) continue;
    const movement = position[i] - previous[i];
    position[i] = wall;
    // Placing the previous position beyond the wall sends the ball back.
    previous[i] = wall + movement * bounce;
  }
}

// Changes the box size, for example when the phone is rotated.
export function resizeBox(world, width, height) {
  world.width = width;
  world.height = height;
  pushInside(world.x, world.prevX, world.count, world.radius, width);
  pushInside(world.y, world.prevY, world.count, world.radius, height);
}

// Shifts the previous position by the same amount, so the push adds no speed.
function pushInside(position, previous, count, radius, size) {
  const min = nearWall(radius, size);
  const max = size - min;
  for (let i = 0; i < count; i++) {
    const inside = Math.min(max, Math.max(min, position[i]));
    previous[i] += inside - position[i];
    position[i] = inside;
  }
}

// How close a ball's centre may get to a wall. If the box is smaller than
// the ball, both walls meet in the middle.
function nearWall(radius, size) {
  return Math.min(radius, size / 2);
}
