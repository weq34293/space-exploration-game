// Keyboard and mouse, read once a frame: thrust, turn, scan, harvest, boost,
// pause and confirm, plus a click that sets a navigation target on the map.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_HARVEST = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let navTarget = null;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') actions |= ACTION_PAUSE;
    if (event.key.toLowerCase() === 'e') actions |= ACTION_SCAN;
    if (event.key.toLowerCase() === 'h') actions |= ACTION_HARVEST;
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    navTarget = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  /** -1, 0 or 1: which way the ship turns this frame. */
  function turn() {
    const left = keys.has('a') || keys.has('arrowleft') ? 1 : 0;
    const right = keys.has('d') || keys.has('arrowright') ? 1 : 0;
    return right - left;
  }

  /** 0 or 1: the main engine is firing. */
  function thrust() {
    return keys.has('w') || keys.has('arrowup') ? 1 : 0;
  }

  /** 0 or 1: reverse thrust, for braking into a dock. */
  function reverse() {
    return keys.has('s') || keys.has('arrowdown') ? 1 : 0;
  }

  /** 0 or 1: boost burns fuel faster for more thrust. */
  function boost() {
    return keys.has('shift') ? 1 : 0;
  }

  /** The scan and harvest keys are held, not tapped. */
  function scanHeld() {
    return keys.has('e');
  }

  function harvestHeld() {
    return keys.has('h');
  }

  /** Actions queued since the last read, then cleared. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The last clicked point in field coordinates, or null. */
  function takeNavTarget() {
    const target = navTarget;
    navTarget = null;
    return target;
  }

  return { turn, thrust, reverse, boost, scanHeld, harvestHeld, takeActions, takeNavTarget };
}
