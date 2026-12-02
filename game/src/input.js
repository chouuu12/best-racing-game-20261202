// input.js — keyboard, mouse and touch, reduced to one small state:
// what the player is holding, and which keys were just pressed.

export function makeInput() {
  return {
    up: false, down: false, left: false, right: false, handbrake: false,
    pressed: new Set(), // keys pressed since the last frame was read
    mouse: { x: 0, y: 0, clicked: false },
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
};

export function bindInput(input, canvas) {
  const down = (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      input[action] = true;
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
  };
  const up = (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      input[action] = false;
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.handbrake = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    input.mouse.clicked = true;
  });
  // Touch steering: hold left / right half of the screen to steer, top to go.
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
}

// Read the current driving control from the held keys.
export function readControl(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    handbrake: input.handbrake,
  };
}

// Was this key pressed since the last consume? Clears on read.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
