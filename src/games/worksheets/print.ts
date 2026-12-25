// A print: the exercise and its pages in order. The preview shows the first page, paper all of them.
import type { PaperOptions, PaperSheet } from '../../engine/math/paper.ts';
import type { Leaf, Numbered, SolvedTarget } from '../../engine/paper.ts';
import type { Sequence } from '../../engine/puzzle/pattern.ts';
import type { Size, Sudoku } from '../../engine/puzzle/sudoku.ts';
import type { Book, Passage } from '../../engine/reading.ts';
import type { Trail } from '../../engine/trails.ts';
import { dirOf } from '../../i18n/config.ts';
import { pageLocale } from '../../i18n/index.ts';

export type Print =
  | { id: 'speed-math'; leaves: Leaf<PaperSheet>[]; options: PaperOptions; mix: string }
  | { id: 'sudoku'; leaves: Leaf<Numbered<Sudoku>>[]; size: Size; large: boolean }
  | { id: 'pattern'; leaves: Leaf<Numbered<Sequence>>[]; hard: boolean; large: boolean }
  | { id: 'target'; leaves: Leaf<Numbered<SolvedTarget>>[]; hard: boolean; large: boolean }
  | { id: 'trail-making'; leaves: Leaf<Numbered<Trail>>[]; large: boolean }
  | {
      id: 'read-aloud';
      leaves: Leaf<Numbered<Passage>>[];
      books: Record<string, Book>;
      large: boolean;
    };

/** A sheet number as printed: 3F7A, or without Latin letters, 16250, where text runs from the right. */
export const sheetName = (number: string): string =>
  dirOf(pageLocale()) === 'rtl' ? String(parseInt(number, 16)) : number;
