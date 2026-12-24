import { defineSite } from './standards/site.ts';

export default defineSite({
  name: 'MiMynd',
  dir: 'dist',
  base: '/MiMynd/',
  // Every page in every language.
  maxPages: 60,
  // Photos of famous faces in Name and Face, loaded only when that mode is played.
  allowExternal: [/^https:\/\/image\.tmdb\.org\//],
});
