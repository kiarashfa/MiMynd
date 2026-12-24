// The exercises on paper: their names, their icons, and the page in the app each belongs to.
import type { PaperId } from '../../engine/paper.ts';
import type { PuzzleKind } from '../../engine/puzzle/daily.ts';
import type { MessageKey } from '../../i18n/index.ts';

export const TITLE: Record<PaperId, MessageKey> = {
  'speed-math': 'game.speedMath',
  sudoku: 'paper.sudoku',
  pattern: 'puzzle.kind.pattern',
  target: 'puzzle.kind.target',
  'trail-making': 'game.trailMaking',
  'read-aloud': 'game.readAloud',
};
export const HOME: Record<PaperId, { path: string; name: MessageKey }> = {
  'speed-math': { path: 'games/speed-math/', name: 'game.speedMath' },
  sudoku: { path: 'puzzle/', name: 'puzzle.title' },
  pattern: { path: 'puzzle/', name: 'puzzle.title' },
  target: { path: 'puzzle/', name: 'puzzle.title' },
  'trail-making': { path: 'games/trail-making/', name: 'game.trailMaking' },
  'read-aloud': { path: 'games/read-aloud/', name: 'game.readAloud' },
};
/** The sheet for the puzzle of the day. Path Memory has none, so it opens the first puzzle. */
export const forPuzzle = (kind: PuzzleKind): PaperId =>
  kind === 'target' || kind === 'pattern' ? kind : 'sudoku';
