// Builds the picture pool for Picture Recall from three sibling sites on kiarashfa.github.io:
// Xefy (food), eXir (drinks) and Markey (cars). Their folders are only read, never changed.
//
//   node scripts/recall/curate.mjs [parent folder of the three projects]
//
// Writes src/content/pictures/pool.json: for each theme, pictures with a title, a group (for fair
// look-alike distractors), the address of the picture on its own site, and the address of the page
// that carries its credit. Credits stay with each source site; this file only points to them.
// It also copies OFFLINE_PER_THEME pictures per theme, resized, into public/images/recall/ so the
// game works without a connection.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PARENT = path.resolve(process.argv[2] ?? path.join(ROOT, '..'));
const ONLINE_PER_THEME = 90;
const OFFLINE_PER_THEME = 20;
const MIN_GROUP = 6;
const OFFLINE_WIDTH = 360;
/** Licenses that allow sharing copies with credit: public domain, CC0, CC BY and CC BY-SA. */
const SHAREABLE = /^(public domain|cc0\b|cc by(-sa)? \d)/i;

const read = (...p) => JSON.parse(fs.readFileSync(path.join(PARENT, ...p), 'utf8'));

/** A fixed shuffle (seeded), so the pool only changes when the sources change. */
function shuffle(items, seed) {
  let s = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const bag = [...items];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

/** Keeps groups with enough members, then takes pictures round-robin across groups. */
function balance(items, count, seed) {
  const groups = new Map();
  for (const item of shuffle(items, seed)) {
    const list = groups.get(item.group) ?? [];
    list.push(item);
    groups.set(item.group, list);
  }
  const usable = [...groups.values()].filter((g) => g.length >= MIN_GROUP);
  const out = [];
  while (out.length < count && usable.some((g) => g.length)) {
    for (const g of usable) if (g.length && out.length < count) out.push(g.shift());
  }
  return out;
}

function food() {
  const credits = read('Xefy', 'src', 'data', 'image-credits.json');
  const recipes = new Map(read('Xefy', 'dist', 'catalog-index.json').map((r) => [r.slug, r]));
  return credits
    .filter((c) => c.kind === 'recipe' && SHAREABLE.test(c.license) && recipes.has(c.slug))
    .map((c) => ({
      id: c.slug,
      title: recipes.get(c.slug).title,
      group: recipes.get(c.slug).tags.course[0] ?? 'other',
      src: `/Xefy/${c.files.card}`,
      file: path.join(PARENT, 'Xefy', 'public', c.files.card),
      credit: `/Xefy/attributions/#recipe-${c.slug}`,
    }));
}

function drinks() {
  const credits = Object.values(read('eXir', 'src', 'data', 'image-attributions.json'));
  const drinksBySlug = new Map(
    read('eXir', 'dist', 'catalog-index.json').drinks.map((d) => [d.slug, d]),
  );
  return credits
    .filter(
      (c) =>
        c.kind === 'drink' &&
        SHAREABLE.test(c.attribution?.license ?? '') &&
        drinksBySlug.has(c.slug),
    )
    .map((c) => ({
      id: c.slug,
      title: drinksBySlug.get(c.slug).title,
      group: drinksBySlug.get(c.slug).category[0] ?? 'other',
      src: `/eXir${c.renditions.card.file}`,
      file: path.join(PARENT, 'eXir', 'public', c.renditions.card.file),
      credit: `/eXir/drinks/${c.slug}/`,
    }));
}

function cars() {
  const photos = read('Markey', 'dist', 'profile-photos.json').entries;
  const catalogue = new Map(read('Markey', 'dist', 'catalogue.json').cars.map((c) => [c.id, c]));
  return photos
    .filter((e) => {
      const credit = e.photos[0]?.credit ?? '';
      const license = credit.slice(credit.lastIndexOf(', ') + 2);
      return catalogue.has(e.id) && SHAREABLE.test(license);
    })
    .map((e) => ({
      id: e.id,
      title: catalogue.get(e.id).name,
      group: catalogue.get(e.id).bodyStyles?.[0] ?? 'other',
      src: e.photos[0].thumb,
      file: path.join(PARENT, 'Markey', 'dist', e.photos[0].thumb.replace(/^\/Markey\//, '')),
      credit: e.url,
      // One picture per model: generations of the same car share a parent.
      key: catalogue.get(e.id).parent ?? e.id,
    }));
}

const themes = { food: food(), drinks: drinks(), cars: cars() };
const pool = {};
const offline = [];
for (const [theme, items] of Object.entries(themes)) {
  const seen = new Set();
  const present = items.filter((i) => {
    const key = i.key ?? i.title.toLowerCase();
    if (seen.has(key) || !fs.existsSync(i.file)) return false;
    seen.add(key);
    return true;
  });
  const online = balance(present, ONLINE_PER_THEME, `online:${theme}`);
  const bundled = new Set(balance(online, OFFLINE_PER_THEME, `offline:${theme}`).map((i) => i.id));
  pool[theme] = online.map(({ file, key, ...rest }) => ({
    ...rest,
    ...(bundled.has(rest.id) ? { offline: `images/recall/${theme}/${rest.id}.webp` } : {}),
  }));
  for (const i of online) if (bundled.has(i.id)) offline.push({ theme, ...i });
  console.log(
    `${theme}: ${items.length} shareable, ${online.length} in the pool, ${bundled.size} offline`,
  );
}

// Offline copies: resized in the installed Chrome, so no image library is needed.
const { chromium } = createRequire(path.join(ROOT, 'package.json'))('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(ROOT, 'package.json')).href);
const outDir = path.join(ROOT, 'public', 'images', 'recall');
fs.rmSync(outDir, { recursive: true, force: true });
for (const item of offline) {
  const data = `data:image/webp;base64,${fs.readFileSync(item.file).toString('base64')}`;
  const webp = await page.evaluate(
    async ([src, width]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const scale = Math.min(1, width / img.naturalWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.8);
    },
    [data, OFFLINE_WIDTH],
  );
  const target = path.join(outDir, item.theme, `${item.id}.webp`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, Buffer.from(webp.split(',')[1], 'base64'));
}
await browser.close();

const target = path.join(ROOT, 'src', 'content', 'pictures', 'pool.json');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, `${JSON.stringify(pool, null, 2)}\n`);
console.log(`Wrote ${path.relative(ROOT, target)} and ${offline.length} offline pictures.`);
