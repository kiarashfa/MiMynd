// Daily plan sessions and self-checks in the event log.

import { appendEvent, listEvents, type LogEvent } from './events.ts';

export type SessionMode = 'standard' | 'quick';

/** A completed daily plan: mode and the exercises it held. */
export interface SessionPayload {
  m: SessionMode;
  g: string[];
}

/**
 * A self-check: counting time (c), Stroop matching and mixed list times (sm, sx), words recalled
 * (r) of the list shown (rl). A part that was skipped is left out.
 */
export interface SelfCheckPayload {
  c?: number;
  sm?: number;
  sx?: number;
  r?: number;
  rl?: string[];
}

export interface Stored<P> {
  id: string;
  ts: number;
  day: string;
  p: P;
}

const pick = <P>(events: LogEvent[], type: LogEvent['t']): Stored<P>[] =>
  events.filter((e) => e.t === type).map((e) => ({ id: e.id, ts: e.ts, day: e.day, p: e.p as P }));

export function recordSession(payload: SessionPayload) {
  return appendEvent('session.completed', payload);
}

export function recordSelfCheck(payload: SelfCheckPayload) {
  return appendEvent('selfcheck.recorded', payload);
}

export async function listActivity(): Promise<{
  sessions: Stored<SessionPayload>[];
  checks: Stored<SelfCheckPayload>[];
}> {
  const events = await listEvents();
  return {
    sessions: pick<SessionPayload>(events, 'session.completed'),
    checks: pick<SelfCheckPayload>(events, 'selfcheck.recorded'),
  };
}
