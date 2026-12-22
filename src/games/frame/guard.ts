// While a run is on, the browser's Back asks before leaving it and a reload or closed tab warns.
// Each screen of a run takes the guard while it shows; the last one to go lets it go.

let screens = 0;
let onBack: (() => void) | undefined;
let pushed = false;
let ownBack = false;

const isOurs = () => (history.state as { mmRun?: boolean } | null)?.mmRun === true;
const push = () => {
  // Going back to the entry underneath must not jump to where that screen was scrolled.
  history.scrollRestoration = 'manual';
  history.pushState({ mmRun: true }, '');
  pushed = true;
};

function popState() {
  if (ownBack) {
    ownBack = false;
    return;
  }
  if (screens === 0) return;
  push();
  onBack?.();
}

const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();

/** Guards the run for one screen; returns the release. */
export function guardRun(back: () => void): () => void {
  if (screens === 0) {
    window.addEventListener('popstate', popState);
    window.addEventListener('beforeunload', beforeUnload);
    if (!pushed) push();
  }
  screens += 1;
  onBack = back;
  return () => {
    screens -= 1;
    // The next screen of the same run mounts in the same update, so look again after it.
    queueMicrotask(() => {
      if (screens > 0) return;
      window.removeEventListener('beforeunload', beforeUnload);
      if (pushed && isOurs()) {
        ownBack = true;
        history.back();
      }
      pushed = false;
    });
  };
}

// After leaving a run by choice, focus goes to the setup screen's title, not to the page.
let left = false;
export const markLeft = () => (left = true);
export function takeLeft(): boolean {
  const was = left;
  left = false;
  return was;
}
