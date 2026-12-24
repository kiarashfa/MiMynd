// Refreshes src/content/people/fa.json: the photos of the Iranian actors, and the Persian names of
// the actors in tmdb.json.
//
//   node --env-file=.env scripts/tmdb/persian.mjs
//
// Run it right after curate.mjs: TMDB's terms allow keeping its data for at most six months, and a
// new list may bring actors without a Persian name. Who is on the Iranian list, with name, tier and
// era, is chosen by hand in the file itself. A photo stays as long as TMDB still has it. Missing
// names come from Wikidata (CC0); names that are already there are never changed.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY = process.env.TMDB_API_KEY;
if (!KEY) {
  console.error('TMDB_API_KEY is not set. Run with: node --env-file=.env scripts/tmdb/persian.mjs');
  process.exit(1);
}
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src/content/people');
const read = (file) => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
const data = read('fa.json');
const common = read('tmdb.json').people;

async function images(id) {
  const token = KEY.length > 60;
  const url = new URL(`https://api.themoviedb.org/3/person/${id}/images`);
  if (!token) url.searchParams.set('api_key', KEY);
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${KEY}` } : {} });
  if (!res.ok) throw new Error(`TMDB answered ${res.status} for ${id}`);
  return (await res.json()).profiles.map((p) => p.file_path);
}

const kept = [];
for (const person of data.people) {
  const photos = await images(person.id);
  if (!photos.length) console.warn(`No photo any more, taken off the list: ${person.name}`);
  else kept.push(photos.includes(person.path) ? person : { ...person, path: photos[0] });
}

const missing = common.filter((p) => !data.names[p.id]);
if (missing.length) {
  const ids = missing.map((p) => `"${p.id}"`).join(' ');
  const query = `SELECT ?t ?l WHERE { VALUES ?t { ${ids} } ?x wdt:P4985 ?t ; rdfs:label ?l . FILTER(LANG(?l) = "fa") }`;
  const res = await fetch(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
    { headers: { 'User-Agent': 'label-lookup/1.0 (generic script)' } },
  );
  if (!res.ok) throw new Error(`Wikidata answered ${res.status}`);
  for (const b of (await res.json()).results.bindings) data.names[b.t.value] ??= b.l.value;
}
const ids = new Set(common.map((p) => String(p.id)));
const names = Object.fromEntries(Object.entries(data.names).filter(([id]) => ids.has(id)));

const fetched = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(DIR, 'fa.json'),
  `${JSON.stringify({ fetched, names, people: kept }, null, 2)}\n`,
);
const nameless = common.filter((p) => !names[p.id]).map((p) => p.name);
console.log(
  `${kept.length} Iranian actors, ${missing.length - nameless.length} new Persian names.`,
);
if (missing.length) console.log('Read the new names through: half-spaces are often missing.');
if (nameless.length) console.log(`Still without a Persian name: ${nameless.join(', ')}`);
