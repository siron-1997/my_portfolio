export const lightningDefaults = {
  mode: 'auto',
  intensity: 1,
  interval: 0,
  decay: 0.22,
  position: -1,
};

export function lightningState() {
  return {
    wait: 2,
    flash: 0,
    x: 0.5,
    requested: false,
    cooldown: 0,
    interval: 0,
  };
}

// A manual sample lights the same sky and landscape as a natural storm.
// All timings are in seconds, regardless of the display's refresh rate.
export function advanceLightning(
  state: ReturnType<typeof lightningState>,
  controls: typeof lightningDefaults,
  storm: number,
  dt: number,
  paused: boolean,
  random = Math.random,
) {
  const manual = state.requested;
  state.requested = false;
  const strength = controls.mode === 'test' ? 1 : storm;
  state.cooldown = Math.max(0, state.cooldown - dt);
  if (paused || controls.mode === 'off' || controls.intensity === 0) {
    state.flash = 0;
    state.wait = 2;
    return;
  }
  if (state.interval !== controls.interval) {
    state.interval = controls.interval;
    state.wait = controls.interval || 2;
  }
  if (strength) state.wait -= dt;
  else state.wait = 2;
  if ((manual || state.wait <= 0) && state.cooldown === 0) {
    state.x =
      controls.position < 0 ? 0.16 + random() * 0.68 : controls.position / 100;
    state.flash = Math.min(0.42, 0.29 * controls.intensity * (strength || 1));
    state.wait = controls.interval || 4 + random() * 7;
    state.cooldown = 1;
  } else {
    state.flash *= Math.exp(-dt / controls.decay);
    if (state.flash < 0.002) state.flash = 0;
  }
}
