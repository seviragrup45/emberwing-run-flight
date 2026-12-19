// Emberwing Run — keyboard and mouse input.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) hooks.onKey(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });
  canvas.addEventListener('click', () => hooks.onClick());

  return {
    read() {
      let pitch = 0, roll = 0, yaw = 0, throttle = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) pitch += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) pitch -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
      if (keys.has('KeyQ')) yaw -= 1;
      if (keys.has('KeyE')) yaw += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) throttle += 1;
      if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) throttle -= 1;
      if (mouse.active && !pitch && !roll) {
        // Mouse steers like a stick: up-screen climbs, sideways banks.
        if (Math.abs(mouse.y) > 0.14) pitch = -mouse.y * 0.9;
        if (Math.abs(mouse.x) > 0.12) roll = mouse.x;
      }
      return { pitch, roll, yaw, throttle, boost: keys.has('Space'), brake: keys.has('KeyB') };
    },
  };
}
