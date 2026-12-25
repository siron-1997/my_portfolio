// Run from frontend after next build. Excludes runtime imports and prefetches.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const { pages } = JSON.parse(
  readFileSync('.next/app-build-manifest.json', 'utf8'),
);
// Allow a small margin above the Phase 5 measurements, in KiB.
const budgets = {
  '/layout': 170,
  '/page': 330,
  '/_not-found/page': 170,
  '/(pages)/about/page': 230,
  '/(pages)/contact/page': 265,
  '/(pages)/works/page': 265,
  '/(pages)/works/rc-plane-2/page': 170,
  '/(pages)/works/symphony/page': 170,
  '/(pages)/works/3d/[slug]/page': 230,
};
const sizes = new Map();
for (const [route, budget] of Object.entries(budgets)) {
  if (!pages[route]) throw new Error('Missing manifest entry ' + route);
  const files = new Set([...pages['/layout'], ...pages[route]]);
  let bytes = 0;
  for (const file of files) {
    if (!file.endsWith('.js')) continue;
    if (!sizes.has(file)) {
      sizes.set(file, gzipSync(readFileSync('.next/' + file)).length);
    }
    bytes += sizes.get(file);
  }
  console.info(route, (bytes / 1024).toFixed(1), '/', budget, 'KiB');
  if (bytes > budget * 1024) process.exitCode = 1;
}
