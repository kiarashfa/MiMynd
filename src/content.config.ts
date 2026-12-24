// Content collections: the Learn articles, written in MDX, in a folder for each language.

import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { locales } from './i18n/config.ts';
import { ICONS, type IconName } from './lib/icons.ts';

const learn = defineCollection({
  loader: glob({ pattern: '*/*.mdx', base: './src/content/learn' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** Position in the list on the Learn page. */
    order: z.number(),
    /** The line icon on the article's tile (a name from src/lib/icons.ts). */
    icon: z.enum(Object.keys(ICONS) as [IconName, ...IconName[]]),
    lang: z.enum(locales),
  }),
});

export const collections = { learn };
