// Fails when a text file in the repository (or a folder given on the command line, such as the
// build) contains a long dash. Extra patterns can come from a file, one regular expression per line.
//
//   node scripts/check-text.mjs                       sources
//   node scripts/check-text.mjs dist                  a build
//   node scripts/check-text.mjs --patterns file.txt   sources, plus the patterns in file.txt

import fs from 'node:fs';
import path from 'node:path';

const LONG_DASH = '\u2014';
const TEXT =
  /\.(astro|svelte|ts|mts|js|mjs|cjs|json|webmanifest|md|mdx|css|html|xml|txt|yml|yaml|svg)$/i;
const SKIP_DIRS = new Set(['node_modules', '.git', '.astro', 'dist', '.results', '.report']);
const SKIP_FILES = new Set(['LICENSE', 'package-lock.json']);
const DEFAULT_ROOTS = [
  'src',
  'scripts',
  'tests',
  'public',
  '.github',
  'README.md',
  'THIRD_PARTY.md',
  'astro.config.ts',
  'package.json',
  'svelte.config.js',
  'tsconfig.json',
];
function readPatterns(file) {
  if (!file) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => new RegExp(line, 'i'));
}

function* files(entry, explicit) {
  if (!fs.existsSync(entry)) return;
  const stat = fs.statSync(entry);
  if (stat.isFile()) {
    if (TEXT.test(entry) || !path.extname(entry)) yield entry;
    return;
  }
  for (const name of fs.readdirSync(entry)) {
    if ((!explicit && SKIP_DIRS.has(name)) || SKIP_FILES.has(name)) continue;
    yield* files(path.join(entry, name), explicit);
  }
}

/** Lines like "src/a.ts:12: long dash" for every problem under `roots`. */
export function findProblems(roots = DEFAULT_ROOTS, explicit = false, patternFile = '') {
  const patterns = readPatterns(patternFile);
  const problems = [];
  for (const root of roots) {
    for (const file of files(root, explicit)) {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        const where = `${file.replaceAll('\\', '/')}:${i + 1}`;
        if (line.includes(LONG_DASH)) problems.push(`${where}: long dash`);
        for (const re of patterns)
          if (re.test(line)) problems.push(`${where}: matches ${re.source}`);
      });
    }
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/').replace(/^\/?/, '/')}`) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--patterns');
  const patternFile = at >= 0 ? (args.splice(at, 2)[1] ?? '') : '';
  const problems = findProblems(args.length ? args : DEFAULT_ROOTS, args.length > 0, patternFile);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}
