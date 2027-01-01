// The stats panel. Errors are written by the small script in index.html.
// Values are averaged over half a second, because Safari rounds its timer
// to about 1 ms and a single reading would mean little.
const REFRESH_MS = 500;

export function createStats() {
  const panel = document.getElementById('stats');
  const toggle = document.getElementById('stats-toggle');
  const fps = document.getElementById('stat-fps');
  const physics = document.getElementById('stat-physics');
  const draw = document.getElementById('stat-draw');
  const count = document.getElementById('stat-count');

  let frames = 0;
  let elapsed = 0;
  let physicsTotal = 0;
  let drawTotal = 0;

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.textContent = panel.hidden ? 'Show stats' : 'Hide stats';
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });

  return {
    record(frameMs, physicsMs, drawMs, particleCount) {
      frames++;
      elapsed += frameMs;
      physicsTotal += physicsMs;
      drawTotal += drawMs;
      if (elapsed < REFRESH_MS) return;
      fps.textContent = ((frames * 1000) / elapsed).toFixed(0);
      physics.textContent = (physicsTotal / frames).toFixed(2);
      draw.textContent = (drawTotal / frames).toFixed(2);
      count.textContent = particleCount;
      frames = elapsed = physicsTotal = drawTotal = 0;
    },
  };
}
