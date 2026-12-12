// Keyboard and pointer input. Clicks are resolved against the renderer's clickable regions
// (rebuilt every frame); one-shot key presses are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_TURN = 4;
export const ACTION_MUTE = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_TURN = new Set(['KeyE']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, toLogical, onClick) {
  let actions = 0;
  let lastCardKey = -1;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_TURN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_TURN;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (/^Digit[1-9]$/.test(event.code)) {
      if (!event.repeat) lastCardKey = Number(event.code.slice(5)) - 1;
    } else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    onClick(point.x, point.y);
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The hand index of the last number key pressed, or -1 when none (consumed on read). */
    takeCardKey() {
      const taken = lastCardKey;
      lastCardKey = -1;
      return taken;
    },
  };
}
