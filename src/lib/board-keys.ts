// Arrow keys on a board of scattered buttons: move focus to the nearest button in that direction.

const DIRECTIONS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/**
 * Handles an arrow key on `board`, whose buttons carry `data-x` and `data-y` (percent). Returns
 * true when it moved the focus.
 */
export function moveOnBoard(event: KeyboardEvent, board: HTMLElement | undefined): boolean {
  const dir = DIRECTIONS[event.key];
  if (!dir || !board) return false;
  const buttons = [...board.querySelectorAll<HTMLElement>('[data-x]')];
  const at = (el: HTMLElement) => ({ x: Number(el.dataset['x']), y: Number(el.dataset['y']) });
  const current = buttons.find((b) => b === document.activeElement);
  const from = current ? at(current) : { x: 50, y: 50 };
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const b of buttons) {
    if (b === current) continue;
    const p = at(b);
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 0 && current) continue;
    const score = Math.abs(along) + 2 * Math.abs(dx * dir[1] + dy * dir[0]);
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  if (!best) return false;
  event.preventDefault();
  best.focus();
  return true;
}
