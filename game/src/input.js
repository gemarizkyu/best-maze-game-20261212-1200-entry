// Keyboard and mouse. Held movement keys expose a desired direction; clicks
// queue a target cell for path-walking; one-shot actions (confirm, pause,
// restart, mute, help) are flags the main loop drains once per frame.

export const ACT_CONFIRM = 1;
export const ACT_PAUSE = 2;
export const ACT_RESTART = 4;
export const ACT_MUTE = 8;
export const ACT_HELP = 16;

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
};

export function createInput(canvas, toCell) {
  const held = [];
  let actions = 0;
  let clickCell = null;
  let hoverCell = null;

  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      if (!held.includes(event.code)) held.push(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACT_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACT_PAUSE;
    else if (event.code === 'KeyR') actions |= ACT_RESTART;
    else if (event.code === 'KeyM') actions |= ACT_MUTE;
    else if (event.code === 'KeyH') actions |= ACT_HELP;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const at = held.indexOf(event.code);
    if (at !== -1) held.splice(at, 1);
  });
  window.addEventListener('blur', () => {
    held.length = 0;
  });

  function pointerCell(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    return toCell(x, y);
  }
  canvas.addEventListener('pointerdown', (event) => {
    clickCell = pointerCell(event);
    actions |= ACT_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    hoverCell = pointerCell(event);
  });

  return {
    // The most recently pressed movement key wins, so corners feel responsive.
    direction() {
      if (held.length === 0) return null;
      return KEY_DIRS[held[held.length - 1]];
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const cell = clickCell;
      clickCell = null;
      return cell;
    },
    hover() {
      return hoverCell;
    },
  };
}
