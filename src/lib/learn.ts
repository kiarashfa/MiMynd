// The Learn articles as the index, the article page and its list need them: in reading order,
// with a reading time worked out from the text.
import { getCollection } from 'astro:content';
import type { IconName } from './icons.ts';

/** Reading speed for the "N min read" line. */
const WORDS_PER_MINUTE = 200;

export interface Article {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  /** 1-based position in the list. */
  number: number;
  minutes: number;
  /** Shared by the index card and the list item on the article page (view transition name). */
  card: string;
}

export const readMinutes = (text: string) =>
  Math.max(1, Math.round(text.trim().split(/\s+/).length / WORDS_PER_MINUTE));

export async function loadArticles(): Promise<Article[]> {
  const all = (await getCollection('learn')).sort((a, b) => a.data.order - b.data.order);
  return all.map((a, i) => ({
    id: a.id,
    title: a.data.title,
    description: a.data.description,
    icon: a.data.icon,
    number: i + 1,
    minutes: readMinutes(a.body ?? ''),
    card: `art-${a.id}`,
  }));
}
