// Keyboard + touch input. Arrows/WASD drive, Shift drifts, Space/X fires the
// item, Enter confirms menus, P pauses, M mutes. Touch zones mirror the keys.
export function makeInput() {
  const keys = new Set();
  const pressed = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, drift: false, item: false };
  addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  const has = (...names) => names.some(n => keys.has(n));
  return {
    touch,
    drive() {
      return {
        throttle: (has('arrowup','w') || touch.gas ? 1 : 0) + (has('arrowdown','s') || touch.brake ? -1 : 0),
        steer: (has('arrowright','d') || touch.right ? 1 : 0) + (has('arrowleft','a') || touch.left ? -1 : 0),
        drift: has('shift') || touch.drift,
        useItem: this.consume(' ', 'x') || touch.item,
      };
    },
    consume(...names) {
      let hit = false;
      for (const n of names) if (pressed.delete(n)) hit = true;
      return hit;
    },
    clearPressed() { pressed.clear(); },
  };
}
