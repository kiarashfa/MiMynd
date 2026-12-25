// The line icon set: 24 grid, stroke 1.7, round caps and joins, drawn in currentColor.
// Icon.astro and Icon.svelte both read these paths, so every screen uses the same drawings.

/** Icons that point forward or back: they turn around where text runs from right to left. */
export const DIRECTIONAL: ReadonlySet<string> = new Set([
  'chevron-left',
  'chevron-right',
  'arrow-right',
  'logout',
  'external',
]);

export const ICONS = {
  today:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  practice:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  progress: '<path d="M3.5 19.5h17"/><path d="M5 15l4.5-5 4 3.5L19.5 6"/>',
  learn:
    '<path d="M12 6.5C10 5 7 4.6 3.8 5.6v12.6c3.2-1 6.2-.6 8.2 1 2-1.6 5-2 8.2-1V5.6C17 4.6 14 5 12 6.5z"/><path d="M12 6.5V19.2"/>',
  about:
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.8h.01" stroke-width="2.4"/>',
  globe:
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.3 2.3 3.5 5.2 3.5 8.5S14.3 18.2 12 20.5c-2.3-2.3-3.5-5.2-3.5-8.5S9.7 5.8 12 3.500z"/>',
  you: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
  'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
  'chevron-right': '<path d="M9.5 6l6 6-6 6"/>',
  'chevron-left': '<path d="M14.5 6l-6 6 6 6"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a4 4 0 0 1-.5 8z"/>',
  download: '<path d="M12 4v11M7.5 10.8l4.5 4.5 4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9M5 19.5h14"/>',
  logout: '<path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10M15 8l4 4-4 4M19 12H9.5"/>',
  trash:
    '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M10 11v5.5M14 11v5.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  zap: '<path d="M13 3.5L5.5 13.5H12l-1 7 7.5-10H12z"/>',
  sliders:
    '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  palette:
    '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2-.9 2-1.8 0-1.4-1.2-1.6-1.2-2.8 0-.9.7-1.5 1.6-1.5H17a3.5 3.5 0 0 0 3.5-3.5C20.5 6.7 16.7 3.5 12 3.5z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01" stroke-width="2.4"/>',
  shield: '<path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  repeat:
    '<path d="M4.5 11V10a3.5 3.5 0 0 1 3.5-3.5h11M16 3.5l3 3-3 3M19.5 13v1a3.5 3.5 0 0 1-3.5 3.5H5M8 14.5l-3 3 3 3"/>',
  lightbulb:
    '<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a6 6 0 0 0-3.4 10.9c.6.5.9 1.1.9 1.6v.5h5V16c0-.5.3-1.1.9-1.6A6 6 0 0 0 12 3.5z"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.7"/><path d="M12 16.8h.01" stroke-width="2.4"/>',
  medal:
    '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.5 9.6L6.5 3.5h4l1.5 3.2M15.5 9.6l2-6.1h-4L12 6.7"/>',
  star: '<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>',
  volume:
    '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
  'volume-off': '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  printer:
    '<path d="M7.5 8.5V4h9v4.5"/><rect x="3.5" y="8.5" width="17" height="8" rx="2"/><path d="M7.5 14h9v6h-9z"/><path d="M17 11.3h.01" stroke-width="2.2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  camera:
    '<path d="M4 8.5a2 2 0 0 1 2-2h1.6l1.2-1.8h6.4l1.2 1.8H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.2"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4.5 7.5l7.5 5.5 7.5-5.5"/>',
  external:
    '<path d="M10 6.5H7a2 2 0 0 0-2 2V17a2 2 0 0 0 2 2h8.5a2 2 0 0 0 2-2v-3M13.5 4.5h6v6M19.5 4.5L11 13"/>',
  pencil: '<path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z"/><path d="M14 7l3 3"/>',
  keyboard:
    '<rect x="3.5" y="6.5" width="17" height="11" rx="2.5"/><path d="M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17.5 10.5h.01M8 14h8" stroke-width="2"/>',
  sprout:
    '<path d="M12 20.5v-8"/><path d="M12 12.5c0-3.8-2.4-6-7-6 0 4 2.3 6 7 6z"/><path d="M12 15c0-3.2 2.1-5.3 7-5.3 0 3.6-2.2 5.3-7 5.3z"/>',
  // Exercises
  'speed-math': '<path d="M7 4.5v7M3.5 8h7"/><path d="M13.5 16h7"/><path d="M5 19.5L19 4.5"/>',
  'read-aloud':
    '<path d="M3.5 6.2c2.6-1.2 5-1 7 .8v11.6c-2-1.7-4.4-1.9-7-.7z"/><path d="M14.6 8.6c1.2 1.1 1.2 5.5 0 6.6M17.8 6.2c2.2 2.4 2.2 9.2 0 11.6"/>',
  'n-back':
    '<rect x="3.5" y="13" width="7" height="7" rx="2"/><rect x="13.5" y="13" width="7" height="7" rx="2"/><path d="M17 10V9a4 4 0 0 0-4-4H8.5"/><path d="M10.5 2.8L8.3 5l2.2 2.2"/>',
  'spatial-span':
    '<rect x="3.5" y="3.5" width="6" height="6" rx="1.8"/><rect x="14.5" y="3.5" width="6" height="6" rx="1.8"/><rect x="9" y="14.5" width="6" height="6" rx="1.8"/><path d="M9.5 6.5h5M17.5 9.5v1.2l-5.5 3.5"/>',
  'word-list':
    '<path d="M9 6.5h11M9 12h11M9 17.5h7"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke-width="2.8"/>',
  'name-face':
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.8 14c.9 1.3 2 1.9 3.2 1.9s2.3-.6 3.2-1.9"/><path d="M9.3 9.8h.01M14.7 9.8h.01" stroke-width="2.6"/>',
  'picture-recall':
    '<rect x="3.5" y="4.5" width="17" height="15" rx="3.2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3L15 13l5 4.5"/>',
  'go-no-go': '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  'trail-making':
    '<circle cx="5.5" cy="17" r="2.2"/><circle cx="12" cy="7" r="2.2"/><circle cx="18.5" cy="16" r="2.2"/><path d="M6.8 15l4-6.2M13.6 8.7l3.8 5.4"/>',
  'visual-search':
    '<circle cx="10.5" cy="10.5" r="6.2"/><path d="M15.2 15.2l5.3 5.3"/><path d="M8 10.5A2.5 2.5 0 0 1 10.5 8"/>',
  'rule-switch': '<path d="M4 8h15M15.5 4.5L19 8l-3.5 3.5M20 16H5M8.5 12.5L5 16l3.5 3.5"/>',
  'self-check':
    '<rect x="5" y="4.5" width="14" height="16" rx="3"/><path d="M9 4.5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v.5"/><path d="M8.7 13l2.4 2.4 4.2-4.8"/>',
  puzzle:
    '<path d="M7 6h3V5a2 2 0 1 1 4 0v1h4a1 1 0 0 1 1 1v3.5h-1a2 2 0 1 0 0 4h1V19a1 1 0 0 1-1 1h-3.5v-1a2 2 0 1 0-4 0v1H7a1 1 0 0 1-1-1v-4h1a2 2 0 1 0 0-4H6V7a1 1 0 0 1 1-1z"/>',
  // The puzzles on paper
  sudoku:
    '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 3.5v17M3.5 12h17"/><path d="M7.8 7.8h.01M16.2 16.2h.01" stroke-width="2.8"/>',
  pattern:
    '<circle cx="4.8" cy="12" r="1.8"/><circle cx="11" cy="12" r="1.8"/><rect x="15.5" y="8" width="5.5" height="8" rx="1.8"/>',
  target:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01" stroke-width="2.8"/>',
  // The questions of Rule Switch: one size, about 17 wide and 12 high (the drop is taller).
  'rule-bigger':
    '<circle cx="5.7" cy="15.4" r="2.2"/><circle cx="14.9" cy="12" r="5" fill="currentColor"/>',
  'rule-smaller':
    '<circle cx="9.1" cy="12" r="5.6"/><circle cx="18.6" cy="15.4" r="1.9" fill="currentColor"/>',
  'rule-even': '<rect x="3.5" y="6.5" width="17" height="11" rx="2.2"/><path d="M12 6.5v11"/>',
  'rule-odd':
    '<rect x="3.5" y="6.5" width="11" height="11" rx="2.2"/><path d="M9 6.5v11"/><rect x="17.6" y="6.5" width="2.9" height="11" rx="1.2" fill="currentColor"/>',
  'rule-ink':
    '<path fill="currentColor" d="M12 5c3 3.6 5.2 6.2 5.2 8.8a5.2 5.2 0 0 1-10.4 0C6.8 11.2 9 8.6 12 5z"/>',
  'rule-word':
    '<path d="M12 7.4C10.2 6 7.4 5.8 3.5 6.5v10.6c3.9-.7 6.7-.4 8.5 1 1.8-1.4 4.6-1.7 8.5-1V6.5c-3.9-.7-6.7-.5-8.5.9z"/><path d="M12 7.4v10.7"/>',
  'rule-match': '<circle cx="9.1" cy="12" r="5.6"/><circle cx="14.9" cy="12" r="5.6"/>',
} as const;

export type IconName = keyof typeof ICONS;
