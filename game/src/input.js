// Keyboard and mouse. Held keys become analogue-feeling driving controls (steering eases in and
// out); one-shot presses for menus are queued so none is lost between frames; the mouse moves a
// pointer over the menus and clicks their buttons.

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  drift: ['Space', 'ShiftLeft', 'ShiftRight'],
};
const PRESS = {
  confirm: ['Enter', 'NumpadEnter', 'Space'],
  back: ['Escape', 'Backspace'],
  pause: ['KeyP', 'Escape'],
  camera: ['KeyC'],
  line: ['KeyL'],
  reset: ['KeyR'],
  mute: ['KeyM'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
};

export function createInput(target) {
  const held = new Set();
  const presses = [];
  const pointer = { x: -1, y: -1, clicked: false, moved: false };
  const drive = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  let steerValue = 0;

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!event.repeat) presses.push(event.code);
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.moved = true;
  });
  target.addEventListener('pointerdown', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.clicked = true;
  });

  const isHeld = (name) => KEYS[name].some((code) => held.has(code));

  return {
    pointer,
    /** The driving controls for this step, with steering eased toward the held direction. */
    driving(dt) {
      const want = (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0);
      const rate = want === 0 ? 7 : Math.sign(want) !== Math.sign(steerValue) ? 9 : 4.5;
      steerValue += (want - steerValue) * Math.min(1, dt * rate);
      if (Math.abs(steerValue) < 0.002) steerValue = 0;
      drive.steer = steerValue;
      drive.throttle = isHeld('up') ? 1 : 0;
      drive.brake = isHeld('down') ? 1 : 0;
      drive.handbrake = isHeld('drift');
      return drive;
    },
    /** Each queued one-shot action name since the last call. */
    takePresses() {
      const out = [];
      for (const code of presses) {
        for (const [name, codes] of Object.entries(PRESS)) if (codes.includes(code)) out.push(name);
      }
      presses.length = 0;
      return out;
    },
    takeClick() {
      const c = pointer.clicked;
      pointer.clicked = false;
      return c;
    },
    anyHeld() {
      return held.size > 0;
    },
  };
}
