// Builds the list of well-known actors for Name and Face (famous faces) from TMDB.
//
//   node --env-file=.env scripts/tmdb/curate.mjs
//
// Needs TMDB_API_KEY in the environment (an API key or a read access token); the key is never
// written anywhere. For each decade since the 1950s it takes the films with the most votes and
// their top-billed actors, adds today's popular actors, and ranks everyone by fame: each film
// counts by its votes relative to the top film of its own decade (so older stars are not ranked
// down for older films having fewer votes), weighted by billing order. The result is src/content/people/tmdb.json: TMDB ids, names, photo
// paths, a fame tier and an era, plus the date it was fetched. TMDB's terms allow keeping such
// data for at most six months, so the app stops using the list after that; run this again sooner.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.error('TMDB_API_KEY is not set. Run with: node --env-file=.env scripts/tmdb/curate.mjs');
  process.exit(1);
}
const BEARER = KEY.length > 40;
const API = 'https://api.themoviedb.org/3';
const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
const BILLING = [1, 0.7, 0.5];
const POPULAR_PAGES = 5;
const TIERS = 3;
const MAX_PEOPLE = 270;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(route, params = {}) {
  const url = new URL(`${API}${route}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  if (!BEARER) url.searchParams.set('api_key', KEY);
  const headers = BEARER ? { Authorization: `Bearer ${KEY}`, accept: 'application/json' } : {};
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers });
    if (res.status === 429) {
      await wait(1000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`TMDB ${route} answered ${res.status}`);
    await wait(40);
    return res.json();
  }
  throw new Error(`TMDB ${route} kept asking to slow down`);
}

const people = new Map();
function add(person, fame, year) {
  if (person.adult || !person.profile_path || ![1, 2].includes(person.gender)) return;
  if (person.known_for_department && person.known_for_department !== 'Acting') return;
  const entry = people.get(person.id) ?? {
    id: person.id,
    name: person.name,
    gender: person.gender === 1 ? 'f' : 'm',
    path: person.profile_path,
    fame: 0,
    years: [],
  };
  entry.fame += fame;
  if (year) entry.years.push(year);
  people.set(person.id, entry);
}

for (const decade of DECADES) {
  const { results } = await get('/discover/movie', {
    sort_by: 'vote_count.desc',
    'primary_release_date.gte': `${decade}-01-01`,
    'primary_release_date.lte': `${decade + 9}-12-31`,
    include_adult: false,
    // Voice parts in animated films do not show the actor's face.
    without_genres: 16,
  });
  const top = Math.max(...results.map((m) => m.vote_count), 1);
  for (const movie of results) {
    const year = Number(movie.release_date?.slice(0, 4)) || undefined;
    const { cast } = await get(`/movie/${movie.id}/credits`);
    for (const actor of cast.filter((c) => c.order < BILLING.length))
      add(actor, (movie.vote_count / top) * (BILLING[actor.order] ?? 0), year);
  }
  console.log(`${decade}s: ${results.length} films`);
}

const popular = [];
for (let page = 1; page <= POPULAR_PAGES; page++)
  popular.push(...(await get('/person/popular', { page })).results);
const votesOf = (person) =>
  (person.known_for ?? [])
    .filter((k) => k.media_type === 'movie' || k.media_type === 'tv')
    .reduce((sum, k) => sum + (k.vote_count ?? 0), 0);
const topPopular = Math.max(...popular.map(votesOf), 1);
for (const person of popular) {
  const years = (person.known_for ?? [])
    .map((k) => Number((k.release_date ?? k.first_air_date ?? '').slice(0, 4)))
    .filter(Boolean)
    .sort();
  // Today's popularity counts as one top-billed hit at most.
  add(person, votesOf(person) / topPopular, years[Math.floor(years.length / 2)]);
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : undefined;
};
const ranked = [...people.values()].sort((a, b) => b.fame - a.fame).slice(0, MAX_PEOPLE);
const out = ranked.map((p, i) => {
  const year = median(p.years);
  return {
    id: p.id,
    name: p.name,
    gender: p.gender,
    path: p.path,
    tier: Math.min(TIERS, 1 + Math.floor((i * TIERS) / ranked.length)),
    era:
      year === undefined ? 'recent' : year < 1985 ? 'classic' : year < 2005 ? 'modern' : 'recent',
  };
});

const target = path.join(ROOT, 'src', 'content', 'people', 'tmdb.json');
fs.mkdirSync(path.dirname(target), { recursive: true });
const fetched = new Date().toISOString().slice(0, 10);
fs.writeFileSync(target, `${JSON.stringify({ fetched, people: out }, null, 2)}\n`);
const count = (k, v) => out.filter((p) => p[k] === v).length;
console.log(
  `Wrote ${out.length} people: tiers ${[1, 2, 3].map((t) => count('tier', t)).join('/')}, eras classic ${count('era', 'classic')}, modern ${count('era', 'modern')}, recent ${count('era', 'recent')}, women ${count('gender', 'f')}.`,
);
