import { NextRequest } from 'next/server';

import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';

import { GET } from '@/app/api/supabase/model/[key]/route';
import { storagePath } from '@/utils/storagePath';

const { single, download } = vi.hoisted(() => ({
  single: vi.fn(),
  download: vi.fn(),
}));
vi.mock('@/services/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
    storage: { from: () => ({ download }) },
  },
}));

function request() {
  return GET(new NextRequest('http://localhost/api/supabase/model/rc_plane'), {
    params: Promise.resolve({ key: 'rc_plane' }),
  });
}

test('download the private model without forwarding URL parameters', async () => {
  single.mockResolvedValueOnce({
    data: { model_url: '/portfolio-works/works/model.glb?version=1' },
  });
  const bytes = readFileSync('public/test/models/rc_plane.glb');
  download.mockResolvedValueOnce({ data: new Blob([new Uint8Array(bytes)]) });
  const response = await request();
  expect(download).toHaveBeenCalledWith('works/model.glb');
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('model/gltf-binary');
  expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);
});

test('missing work returns 404', async () => {
  single.mockResolvedValueOnce({ data: null });
  expect((await request()).status).toBe(404);
});

test.each([null, new Blob(['<html>error</html>']), new Blob(['glTF'])])(
  'reject failed or invalid downloads %#',
  async (data) => {
    single.mockResolvedValueOnce({
      data: { model_url: '/portfolio-works/works/model.glb' },
    });
    download.mockResolvedValueOnce({ data });
    expect((await request()).status).toBe(502);
  },
);

test('only allow bucket-relative image and GLB objects', () => {
  expect(storagePath('/portfolio-works/sub/image.webp?t=1', 'image')).toBe(
    'sub/image.webp',
  );
  for (const invalid of [
    '/other/image.png',
    '/portfolio-works/../x.png',
    '/portfolio-works/out.html',
    '/portfolio-works/a%2fb.png',
    '/portfolio-works/a.glb',
  ]) {
    expect(storagePath(invalid, 'image')).toBeNull();
  }
});
