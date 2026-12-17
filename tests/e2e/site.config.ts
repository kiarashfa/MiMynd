import { defineSite } from './standards/site.ts';

export default defineSite({
  name: 'MiMynd',
  dir: 'dist',
  base: '/MiMynd/',
  // The cookie bar and Google Analytics arrive in a later release.
  analytics: false,
});
