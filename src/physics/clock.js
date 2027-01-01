// Turns uneven screen frames into a whole number of fixed physics steps.
export function createClock({ stepSeconds, maxStepsPerFrame }) {
  return { stepSeconds, maxStepsPerFrame, leftover: 0 };
}

// Stops a rounding error from delaying a step that is due right now.
const ROUNDING_SLACK = 1e-6;

// Returns how many physics steps to run for a frame that took this long.
// Time too short for a whole step is saved for the next frame.
export function stepsForFrame(clock, frameSeconds) {
  if (!Number.isFinite(frameSeconds) || frameSeconds < 0) return 0;
  clock.leftover += frameSeconds;
  const steps = Math.floor(clock.leftover / clock.stepSeconds + ROUNDING_SLACK);
  if (steps > clock.maxStepsPerFrame) {
    // Too far behind: drop the backlog, so one slow frame cannot snowball.
    clock.leftover = 0;
    return clock.maxStepsPerFrame;
  }
  clock.leftover -= steps * clock.stepSeconds;
  return steps;
}
