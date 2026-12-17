// Content collections: the Learn articles, written in MDX.

import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const learn = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/learn' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** Position in the list on the Learn page. */
    order: z.number(),
    lang: z.literal('en'),
  }),
});

export const collections = { learn };
