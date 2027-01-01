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
  iterations = 4, // how many times per step links and collisions are corrected
  collisions = false, // whether balls push each other apart
}) {
  return {
    collisions,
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
// Returns the link's index, or -1 if there is no space.
export function addLink(world, a, b, length) {
  if (world.linkCount >= world.linkLength.length) return -1;
  const k = world.linkCount++;
  world.linkEnds[2 * k] = a;
  world.linkEnds[2 * k + 1] = b;
  world.linkLength[k] = length;
  return k;
}

// Hangs a rope from a pin at x, y. Neighbouring balls just touch.
// Returns the index of the pinned particle, or -1 if there is no space.
export function addRope(world, x, y, links) {
  if (world.count + links + 1 > world.x.length) return -1;
  if (world.linkCount + links > world.linkLength.length) return -1;

  const { width, height, radius } = world;
  const spacing = radius * 2;
  const length = links * spacing;
  const pinX = placeInside(x, radius, width);
  const pinY = placeInside(y, radius, height);

  // Start sideways, towards the side with more room, so the rope swings down.
  // If that side is too narrow, slope down, or up when the floor is too close.
  const roomRight = width - radius - pinX;
  const roomLeft = pinX - radius;
  const across = Math.min(length, Math.max(roomRight, roomLeft));
  const along = Math.sqrt(length * length - across * across);
  const stepX = (roomRight >= roomLeft ? across : -across) / links;
  const stepY = (pinY + along <= height - radius ? along : -along) / links;

  const first = world.count;
  for (let n = 0; n <= links; n++) {
    const i = addParticle(
      world,
      placeInside(pinX + n * stepX, radius, width),
      placeInside(pinY + n * stepY, radius, height)
    );
    if (n > 0) addLink(world, i - 1, i, spacing);
  }
  pinParticle(world, first);
  return first;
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
  hitWalls(x, prevX, pinned, count, world.radius, world.width, world.bounce);
  hitWalls(y, prevY, pinned, count, world.radius, world.height, world.bounce);
  for (let n = 0; n < world.iterations; n++) correctPositions(world);
}

// One pass over everything that limits where a particle may be.
function correctPositions(world) {
  const { count, x, y, pinned, radius } = world;
  pullLinks(world);
  if (world.collisions) pushBallsApart(world);
  // Every pass, or the weight of a pile would squash its bottom row.
  keepBetweenWalls(x, pinned, count, radius, world.width);
  keepBetweenWalls(y, pinned, count, radius, world.height);
}

// Undoes any push through a wall, without a bounce.
function keepBetweenWalls(position, pinned, count, radius, size) {
  const min = nearWall(radius, size);
  const max = size - min;
  for (let i = 0; i < count; i++) {
    if (!pinned[i]) position[i] = Math.min(max, Math.max(min, position[i]));
  }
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

// Checks every pair of balls and separates the ones that overlap.
// Slice 5 replaces this with a grid, which skips pairs that are far apart.
function pushBallsApart(world) {
  const { count, x, y, pinned } = world;
  const touching = world.radius * 2;
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      let dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const squared = dx * dx + dy * dy;
      if (squared >= touching * touching) continue;
      const freeA = 1 - pinned[a];
      const freeB = 1 - pinned[b];
      if (freeA + freeB === 0) continue;
      let distance = Math.sqrt(squared);
      if (distance === 0) dx = distance = 1e-6; // same spot: pick sideways
      const share = (touching - distance) / distance / (freeA + freeB);
      x[a] -= dx * share * freeA;
      y[a] -= dy * share * freeA;
      x[b] += dx * share * freeB;
      y[b] += dy * share * freeB;
    }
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
  const { count, x, y, prevX, prevY, radius } = world;
  if (width === world.width && height === world.height) return;

  // For now let prevX/prevY hold each particle's movement, so that moving
  // the particles around below does not change their speed.
  for (let i = 0; i < count; i++) {
    prevX[i] = x[i] - prevX[i];
    prevY[i] = y[i] - prevY[i];
  }

  // Everything keeps its relative place, so piles do not collapse into a line
  // and pins return when the phone is rotated back.
  scaleToFit(x, count, radius, world.width, width);
  scaleToFit(y, count, radius, world.height, height);
  world.width = width;
  world.height = height;
  for (let n = 0; n < RESIZE_PASSES; n++) correctPositions(world);

  for (let i = 0; i < count; i++) {
    prevX[i] = x[i] - prevX[i];
    prevY[i] = y[i] - prevY[i];
  }
}

// Scaling squeezes links and balls, so correct them more than in a normal step.
const RESIZE_PASSES = 30;

function scaleToFit(position, count, radius, oldSize, newSize) {
  const oldMin = nearWall(radius, oldSize);
  const oldRoom = oldSize - 2 * oldMin;
  const newMin = nearWall(radius, newSize);
  const newRoom = newSize - 2 * newMin;
  const canScale = oldRoom > 0 && Number.isFinite(oldRoom) && Number.isFinite(newRoom);
  for (let i = 0; i < count; i++) {
    const moved = canScale ? newMin + ((position[i] - oldMin) / oldRoom) * newRoom : position[i];
    position[i] = placeInside(moved, radius, newSize);
  }
}

// Returns the nearest position where a whole ball fits between the walls.
function placeInside(position, radius, size) {
  const min = nearWall(radius, size);
  return Math.min(size - min, Math.max(min, position));
}

// How close a ball's centre may get to a wall. If the box is smaller than
// the ball, both walls meet in the middle.
function nearWall(radius, size) {
  if (size === Infinity) return -Infinity; // no walls at all
  return Math.min(radius, size / 2);
}
