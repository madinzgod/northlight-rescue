// input.js — keyboard and touch flight controls. Held keys become a
// smooth stick; taps (drop, gear, de-ice, view, pause) fire once.

export function createInput() {
  return {
    pitch: 0, roll: 0, throttleDelta: 0,
    pressed: {}, // one-shot actions consumed by the game loop
    keys: new Set(),
    touch: { pitch: 0, roll: 0, throttleDelta: 0 },
  };
}

const TAP_ACTIONS = {
  Space: 'drop', KeyG: 'gear', KeyI: 'deice', KeyC: 'cockpit',
  KeyM: 'chart', KeyP: 'pause', Enter: 'confirm',
  ArrowLeft: 'chooseLeft', ArrowRight: 'chooseRight',
};

export function attachInput(canvas, input, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) { gestured = true; if (onFirstGesture) onFirstGesture(); }
  };
  window.addEventListener('keydown', (e) => {
    gesture();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat && TAP_ACTIONS[e.code]) input.pressed[TAP_ACTIONS[e.code]] = true;
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  // Touch: left half steers, right edge is the throttle, tap drops.
  let touchStart = null;
  canvas.addEventListener('touchstart', (e) => {
    gesture();
    const t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY, time: performance.now() };
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    if (touchStart.x > window.innerWidth * 0.78) {
      input.touch.throttleDelta = Math.max(-1, Math.min(1, -dy / 90));
    } else {
      input.touch.roll = Math.max(-1, Math.min(1, dx / 95));
      input.touch.pitch = Math.max(-1, Math.min(1, -dy / 95));
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    if (touchStart && performance.now() - touchStart.time < 220) {
      input.pressed.drop = true;
      input.pressed.confirm = true;
    }
    touchStart = null;
    input.touch.pitch = 0;
    input.touch.roll = 0;
    input.touch.throttleDelta = 0;
    e.preventDefault();
  }, { passive: false });
}

// Fold held keys + touch into this frame's stick position.
export function pollInput(input) {
  const k = input.keys;
  let pitch = 0;
  let roll = 0;
  let throttleDelta = 0;
  if (k.has('KeyW') || k.has('ArrowUp')) pitch += 1;
  if (k.has('KeyS') || k.has('ArrowDown')) pitch -= 1;
  if (k.has('KeyA')) roll -= 1;
  if (k.has('KeyD')) roll += 1;
  if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyR')) throttleDelta += 1;
  if (k.has('ControlLeft') || k.has('ControlRight') || k.has('KeyF')) throttleDelta -= 1;
  input.pitch = clampStick(pitch + input.touch.pitch);
  input.roll = clampStick(roll + input.touch.roll);
  input.throttleDelta = clampStick(throttleDelta + input.touch.throttleDelta);
  return input;
}

function clampStick(v) {
  return Math.max(-1, Math.min(1, v));
}

export function consumePress(input, action) {
  if (input.pressed[action]) {
    input.pressed[action] = false;
    return true;
  }
  return false;
}
