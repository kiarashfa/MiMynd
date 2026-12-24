// The Learn articles as the index, the article page and its list need them: in reading order,
// with a reading time worked out from the text.
import { getCollection, type CollectionEntry } from 'astro:content';
import { defaultLocale, type Locale } from '../i18n/config.ts';
import type { IconName } from './icons.ts';

/** Reading speed for the "N min read" line. */
const WORDS_PER_MINUTE = 200;

export interface Article {
  /** The same in every language: it is the address of the article. */
  id: string;
  title: string;
  description: string;
  icon: IconName;
  /** 1-based position in the list. */
  number: number;
  minutes: number;
  /** Shared by the index card and the list item on the article page (view transition name). */
  card: string;
  /** The language it is written in: English until an article is translated. */
  lang: Locale;
  entry: CollectionEntry<'learn'>;
}

export const readMinutes = (text: string) =>
  Math.max(1, Math.round(text.trim().split(/\s+/).length / WORDS_PER_MINUTE));

/** Files are `<language>/<article>.mdx`. */
const slugOf = (id: string) => id.slice(id.indexOf('/') + 1);

export async function loadArticles(locale: Locale): Promise<Article[]> {
  const all = await getCollection('learn');
  const own = new Map(
    all.filter((a) => a.data.lang === locale).map((a) => [slugOf(a.id), a] as const),
  );
  return all
    .filter((a) => a.data.lang === defaultLocale)
    .map((a) => own.get(slugOf(a.id)) ?? a)
    .sort((a, b) => a.data.order - b.data.order)
    .map((a, i) => ({
      id: slugOf(a.id),
      title: a.data.title,
      description: a.data.description,
      icon: a.data.icon,
      number: i + 1,
      minutes: readMinutes(a.body ?? ''),
      card: `art-${slugOf(a.id)}`,
      lang: a.data.lang,
      entry: a,
    }));
}
