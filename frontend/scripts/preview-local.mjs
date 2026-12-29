// 接続先の設定がなくても、リポジトリの画像と機体で操作を確認できる。
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';

const host = '127.0.0.1';
const port = process.env.PREVIEW_PORT || '17832';
const site = 'http://127.0.0.1:' + port;
const bucket = '/portfolio-works/rc_plane.';
const category = { id: 1, key: '3d', name: '3D' };
const plane = {
  id: 1,
  title: 'RC Plane 2',
  description: 'text',
  key: 'rc_plane',
  slug: '3d/rc_plane',
  created: '2026-01-01',
  created_at: '2026-01-01',
  category_key: category.key,
  category_name: category.name,
  image_url: bucket + 'png',
  model_url: bucket + 'glb',
  alternative_text: 'RC Plane 2',
  introduction_title: 'Introduction',
  introduction_description: 'text',
  controls_title: 'Controls',
  controls_description: 'text',
  controls: [
    'LandingGear',
    'NavigationLight',
    'VerticalStabilizer',
    'Aileron',
    'HorizontalStabilizer',
  ].map((animation_name) => ({
    animation_name,
    title: animation_name,
    description: 'text',
    is_loop: false,
  })),
};
const files = new Map([
  ['png', ['image/png', await readFile('public/test/images/rc_plane.png')]],
  [
    'glb',
    ['model/gltf-binary', await readFile('public/test/models/rc_plane.glb')],
  ],
]);
const server = createServer((req, res) => {
  const { pathname, searchParams: q } = new URL(req.url, site);
  for (const [ext, [type, body]] of files) {
    if (
      pathname.startsWith('/storage/v1/object/') &&
      pathname.endsWith(bucket + ext)
    ) {
      res.writeHead(200, { 'Content-Type': type });
      res.end(body);
      return;
    }
  }
  const row = pathname === '/rest/v1/v_work_categories' ? category : plane;
  if (
    ![
      '/rest/v1/v_works',
      '/rest/v1/v_work_categories',
      '/rest/v1/v_work_detail',
    ].includes(pathname)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  const found =
    (!q.has('slug') || q.get('slug') === 'eq.' + plane.slug) &&
    (!q.has('key') || q.get('key') === 'eq.' + row.key) &&
    (!q.has('id') || Number(q.get('id').slice(3)) > row.id);
  const item = Object.fromEntries(
    (q.get('select') || '')
      .split(',')
      .filter((k) => Object.hasOwn(row, k))
      .map((k) => [k, row[k]]),
  );
  const single = req.headers.accept?.includes('object');
  res.writeHead(!found && single ? 406 : 200, {
    'Content-Type': 'application/json',
  });
  res.end(JSON.stringify(single ? item : found ? [item] : []));
});
server.listen(0, host, () => {
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
  const child = spawn(
    process.execPath,
    [next, 'dev', '--webpack', '-H', host, '-p', port],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'development',
        NEXT_TELEMETRY_DISABLED: '1',
        SUPABASE_URL: 'http://' + host + ':' + server.address().port,
        SUPABASE_SERVICE_ROLE_KEY: 'preview-only',
        NEXT_PUBLIC_SITE_URL: site,
        NEXT_PUBLIC_BASE_URL: site,
        RESEND_API_KEY: '',
        WORKS_REVALIDATE_SECRET: '',
      },
    },
  );
  console.info(
    'ローカル見本を起動します。実際のメールは送信しません。停止は Ctrl+C',
  );
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => child.kill(signal));
  child.once('exit', (code) => {
    server.close();
    process.exitCode = code ?? 0;
  });
});
