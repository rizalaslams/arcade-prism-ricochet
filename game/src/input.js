// Keyboard + mouse state: booleans and positions only, read once per frame.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 480, y: 300, down: false },
    // Edge-triggered actions, cleared by the game each frame after use.
    pressed: new Set(),
  };

  const keyName = (e) => (e.code === 'Space' ? 'space' : e.code.toLowerCase());

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space'].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(keyName(e)));
  window.addEventListener('blur', () => input.keys.clear());

  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  };

  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    if (e.button === 0) {
      input.mouse.down = true;
      input.pressed.add('click');
    }
  });
  window.addEventListener('mouseup', () => (input.mouse.down = false));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

export function axis(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('keya') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('keyd') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('keyw') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('keys') || input.keys.has('arrowdown')) y += 1;
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export function dashHeld(input) {
  return input.keys.has('shiftleft') || input.keys.has('shiftright');
}

export function fireHeld(input) {
  return input.mouse.down || input.keys.has('space');
}
