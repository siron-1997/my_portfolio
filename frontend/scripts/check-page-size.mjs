// Run from frontend after next build. Excludes runtime imports and prefetches.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const { rootMainFiles } = JSON.parse(
  readFileSync('.next/build-manifest.json', 'utf8'),
);

/** Next 16 Webpack はルートごとにクライアント参照を出力する。 */
function entryFiles(route) {
  const path = route === '/layout' ? '/(pages)/page' : route;
  const source = readFileSync(
    '.next/server/app' + path + '_client-reference-manifest.js',
    'utf8',
  );
  const entry = JSON.parse(
    source
      .slice(source.indexOf('={', source.indexOf('["/')) + 1)
      .replace(/;?\s*$/, ''),
  );
  const suffix = 'static/chunks/app' + route + '-';
  const files = Object.values(entry.clientModules)
    .filter((mod) =>
      mod.chunks.some((file) => decodeURIComponent(file).startsWith(suffix)),
    )
    .flatMap((mod) =>
      mod.chunks.filter((file) => file.endsWith('.js')).map(decodeURIComponent),
    );
  if (!files.length) throw new Error('No files for ' + route);
  return files;
}

// Next 16 のランタイムも含む上限（KiB）。Next 15 の旧マニフェストとは計測範囲が異なる。
const budgets = {
  '/layout': 205,
  '/(pages)/page': 360,
  '/_not-found/page': 205,
  '/(pages)/about/page': 260,
  '/(pages)/contact/page': 300,
  '/(pages)/works/page': 300,
  '/(pages)/works/rc-plane-2/page': 205,
  '/(pages)/works/symphony/page': 205,
  '/works/3d/[slug]/page': 260,
  '/(pages)/works/3d/rc_plane/page': 205,
  '/(pages)/works/3d/ar400/page': 205,
  '/(pages)/works/ar400/page': 205,
};
const sizes = new Map();
for (const [route, budget] of Object.entries(budgets)) {
  const files = new Set([
    ...rootMainFiles,
    ...entryFiles('/layout'),
    ...entryFiles(route),
  ]);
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
