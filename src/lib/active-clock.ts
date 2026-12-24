// Exercise time. It stands still while the page is hidden or a question is open over an exercise,
// so a phone call or "Leave this exercise?" never runs down a study clock, skips a card or adds
// to a measured time. Everything timed in an exercise reads this clock and waits with `later`.

let away = 0;
let stoppedSince: number | undefined;
let hidden = false;
let held = false;

function update() {
  if (hidden || held) stoppedSince ??= performance.now();
  else if (stoppedSince !== undefined) {
    away += performance.now() - stoppedSince;
    stoppedSince = undefined;
  }
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    update();
  });

/** Like `performance.now()`, minus the time the clock stood still. */
export function activeNow(): number {
  const now = performance.now();
  return now - away - (stoppedSince === undefined ? 0 : now - stoppedSince);
}

/** Stops or restarts the clock while something is asked. */
export function holdClock(on: boolean) {
  held = on;
  update();
}

/** Waits until nothing is asked, for a step that does not follow the clock, such as loading. */
export async function untilAnswered(): Promise<void> {
  while (held) await new Promise((resolve) => setTimeout(resolve, 50));
}

export interface Later {
  cancel: () => void;
}

/** `setTimeout` in exercise time: the wait does not go on while the clock stands still. */
export function later(fn: () => void, ms: number): Later {
  const due = activeNow() + ms;
  const check = () => {
    const left = due - activeNow();
    if (left < 1) fn();
    else id = setTimeout(check, Math.max(left, 50));
  };
  let id = setTimeout(check, ms);
  return { cancel: () => clearTimeout(id) };
}
