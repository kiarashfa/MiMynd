// Read Aloud: words per minute and which passage comes next.

import { createRng } from './rng.ts';

export type PassageLength = 'short' | 'medium' | 'long';

/** A book that passages are taken from. */
export interface Book {
  title: string;
  author: string;
  /** Year of first publication (of the translation, for a translated book), in the calendar of the language. */
  year?: number;
  translator?: string;
}

export interface Passage {
  id: string;
  lang: string;
  length: PassageLength;
  /** 1 (plain) to 3 (richer vocabulary). */
  level: 1 | 2 | 3;
  /** Key of the book in the language's book list. */
  book: string;
  /** The chapter, story or fable heading as printed in the book, where there is one. */
  title?: string;
  /** Word for word from the book; paragraphs are separated by a blank line. */
  text: string;
}

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function wordsPerMinute(words: number, ms: number): number {
  return ms > 0 ? (words * 60_000) / ms : 0;
}

/** Faster than this is not reading aloud. */
export const MAX_WPM = 280;

/** The passage read longest ago (or never) in this language and length; ties broken by the seed. */
export function pickPassage(
  passages: readonly Passage[],
  lang: string,
  length: PassageLength,
  readIds: readonly string[],
  seed: string,
  level?: Passage['level'],
): Passage | undefined {
  const pool = passages.filter(
    (p) => p.lang === lang && p.length === length && (!level || p.level === level),
  );
  if (pool.length === 0) return undefined;
  const lastRead = (id: string) => readIds.lastIndexOf(id);
  const oldest = Math.min(...pool.map((p) => lastRead(p.id)));
  return createRng(`passage:v1:${seed}`).pick(pool.filter((p) => lastRead(p.id) === oldest));
}
