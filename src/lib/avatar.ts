// The picture marks, as SVG on a 48 grid, shared by the Svelte avatar and the header painter.

import type { MarkId } from '../data/profile.ts';

const PATHS: Record<MarkId, string> = {
  sprout:
    '<path d="M24 36V24" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M24 25c0-6-4-10-11-10 0 6 4 10 11 10Z"/><path d="M24 22c0-5 3.5-9 10-9 0 5.5-3.6 9-10 9Z"/>',
  sun: '<circle cx="24" cy="24" r="7"/><path d="M24 9v4M24 35v4M9 24h4M35 24h4M13.4 13.4l2.8 2.8M31.8 31.8l2.8 2.8M13.4 34.6l2.8-2.8M31.8 16.2l2.8-2.8" stroke-width="3" stroke-linecap="round" fill="none"/>',
  moon: '<path d="M30 12a13 13 0 1 0 6 21 11 11 0 0 1-6-21Z"/>',
  wave: '<path d="M10 22c4.5-5 9.5-5 14 0s9.5 5 14 0M10 30c4.5-5 9.5-5 14 0s9.5 5 14 0" stroke-width="3.2" stroke-linecap="round" fill="none"/>',
  leaf: '<path d="M14 34C14 20 22 12 36 12c0 14-8 22-22 22Z"/>',
  star: '<path d="m24 11 3.8 8.2 8.9 1-6.6 6.1 1.8 8.8L24 30.6l-7.9 4.5 1.8-8.8-6.6-6.1 8.9-1Z"/>',
  hill: '<path d="M8 34c5-9 10-13 16-13s11 4 16 13Z"/><circle cx="31" cy="15" r="4"/>',
  drop: '<path d="M24 10c6 8 10 13 10 18a10 10 0 0 1-20 0c0-5 4-10 10-18Z"/>',
};

export function markSvg(id: MarkId): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor" stroke="currentColor" stroke-width="0">${PATHS[id] ?? PATHS.sprout}</g></svg>`;
}

/** Every mark as SVG, for the inline header painter. */
export const MARK_SVGS: Record<string, string> = Object.fromEntries(
  (Object.keys(PATHS) as MarkId[]).map((id) => [id, markSvg(id)]),
);
