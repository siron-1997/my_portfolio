import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';

import { expect, test } from 'vitest';

import { currentLink, footerFor } from '@/components/layout/siteNavigation';
import nextConfig from '@/next.config.mjs';

test.each([
  ['/', undefined, undefined],
  ['/about', '/about', 'page'],
  ['/works', '/works', 'page'],
  ['/works/3d/rc_plane', '/works', 'true'],
  ['/works/3d/ar400', '/works', 'true'],
  ['/works/symphony', '/works', 'true'],
  ['/works/rc-plane-2', '/works', 'true'],
  ['/works/ar400', '/works', 'true'],
  ['/contact', '/contact', 'page'],
  ['/works-missing', undefined, undefined],
  ['/missing', undefined, undefined],
])('%s では現在地のリンクだけを示す', (path, href, value) => {
  for (const link of ['/about', '/works', '/contact']) {
    expect(currentLink(path, link)).toBe(link === href ? value : undefined);
  }
});

test.each([
  ['/', '/about', 'About'],
  ['/about', '/works', 'Works'],
  ['/works', '/contact', 'Contact'],
  ['/contact', '/', 'Home'],
])('%s の案内は次のページを指す', (path, href, title) => {
  expect(footerFor(path)).toEqual({ compact: false, next: { href, title } });
});

test.each([
  '/works/rc-plane-2',
  '/works/ar400',
  '/works/symphony',
  '/missing',
  '/works/3d-print',
])('%s では下段だけを表示する', (path) => {
  expect(footerFor(path)).toEqual({ compact: false, next: undefined });
});

test.each(['/works/3d/rc_plane', '/works/3d/ar400'])(
  '%s では3D用の低いフッターを表示する',
  (path) => {
    expect(footerFor(path)).toEqual({ compact: true, next: undefined });
  },
);

test('Next.js の X-Powered-By を無効にする', () => {
  expect(nextConfig.poweredByHeader).toBe(false);
});

test.each([
  '/',
  '/works/3d/rc_plane',
  '/api/getCurrentWeather',
  '/draco/draco_decoder.wasm',
  '/missing',
])(
  '%s に共通のセキュリティヘッダーを設定し、CSP は報告のみにする',
  async (path) => {
    const { headers } = await unstable_getResponseFromNextConfig({
      url: `https://example.com${path}`,
      nextConfig,
    });
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Referrer-Policy')).toBe(
      'strict-origin-when-cross-origin',
    );
    expect(headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(headers.get('Permissions-Policy')).toBe(
      'geolocation=(self), camera=(), microphone=(), payment=(), usb=()',
    );
    expect(headers.has('Content-Security-Policy')).toBe(false);
    expect(headers.has('Strict-Transport-Security')).toBe(false);

    const hostname = nextConfig.images?.remotePatterns?.[0].hostname;
    expect(hostname).toMatch(/^[a-z0-9-]+\.supabase\.co$/);
    expect(
      headers.get('Content-Security-Policy-Report-Only')?.split('; '),
    ).toEqual([
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:",
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: blob: https://${hostname}`,
      `connect-src 'self' data: blob: https://${hostname}`,
      "font-src 'self' data:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]);
  },
);
