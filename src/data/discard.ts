// "Do not count this run": the saved result is removed for good, and Undo saves it again.

import { appendEvent, removeEvents, type LogEvent } from './events.ts';

export interface Discard {
  remove: () => Promise<void>;
  restore: () => Promise<void>;
}

/** `changed` hears the event as it stands now: gone, or saved again under a new id. */
export function discardable(
  saved: LogEvent,
  changed: (now: LogEvent | undefined) => void,
): Discard {
  let current = saved;
  return {
    async remove() {
      await removeEvents([current.id]);
      changed(undefined);
    },
    async restore() {
      current = await appendEvent(current.t, current.p, current.v);
      changed(current);
    },
  };
}
