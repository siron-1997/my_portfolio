// レスポンス本文やクエリ文字列をログに出さず、公開ページの異常を検出する。
const site = new URL(process.env.SITE_URL);
if (site.protocol !== 'https:' || site.href !== site.origin + '/') {
  throw new Error('HTTPSのオリジンを指定してください');
}

async function get(path, contentType) {
  const response = await fetch(new URL(path, site), {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (response.status !== 200 ||
      !response.headers.get('content-type')?.startsWith(contentType)) {
    throw new Error('応答が不正です');
  }
  return response;
}

const checks = {
  async home() {
    const page = await (await get('/', 'text/html')).text();
    return page.includes('<title>') && page.includes('/works');
  },
  async works() {
    const response = await get('/api/supabase/works?limit=1', 'application/json');
    const items = await response.json();
    return Array.isArray(items) && items.length === 1 &&
      typeof items[0].slug === 'string' && !JSON.stringify(items).includes('.supabase.co/');
  },
  async sitemap() {
    const xml = await (await get('/sitemap.xml', 'application/xml')).text();
    return xml.includes('<loc>' + site.origin + '/works/3d/rc_plane</loc>');
  },
  async share() {
    const path = '/works/3d/rc_plane';
    const html = await (await get(path, 'text/html')).text();
    const image = '/api/supabase/image/3d/rc_plane';
    if (!html.includes('property="og:url" content="' + site.origin + path + '"') ||
        !html.includes('property="og:image" content="' + site.origin + image + '"')) {
      return false;
    }
    const response = await get(image, 'image/');
    return (await response.arrayBuffer()).byteLength > 0;
  },
};

for (const [name, check] of Object.entries(checks)) {
  const ok = await check().catch(() => false);
  console.log(name, ok ? 'OK' : 'NG');
  if (!ok) process.exitCode = 1;
}
