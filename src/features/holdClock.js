const WAIT = 360; // ms held before it starts to run
const SLOW = 170; // between the first steps, and each one comes a little sooner,
const FAST = 50; // down to this

/** The clock of a + or a − that is held: after a moment it takes a step, and another, faster and faster, until it is let go. */
export function holdClock() {
  let step = () => {};
  let timer = null;
  let steps = 0;
  const run = () => {
    steps += 1;
    timer = setTimeout(run, Math.max(FAST, SLOW - steps * 10));
    step();
  };
  const stop = () => {
    clearTimeout(timer);
    timer = null;
  };
  return {
    /** What a step does now. */
    use(fn) {
      step = fn;
    },
    start() {
      stop();
      steps = 0;
      timer = setTimeout(run, WAIT);
    },
    stop,
    /** Let go: a tap that never ran is one step. */
    tap() {
      stop();
      if (!steps) step();
      steps = 0;
    },
  };
}
