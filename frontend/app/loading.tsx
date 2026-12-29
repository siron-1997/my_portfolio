'use client';

import { usePathname } from 'next/navigation';

import Loading from '@/components/common/Loading';

const titles: Record<string, string> = {
  '/': 'Home',
  '/about': 'About',
  '/contact': 'Contact',
  '/works': 'Works',
};

export default function LoadingPage() {
  const path = usePathname();
  const heading =
    path === '/works'
      ? 'works'
      : path === '/about'
        ? 'about'
        : path === '/contact'
          ? 'contact'
          : undefined;
  // 3Dはモデル側で進捗を表示。制作ノートでは上部バーだけを使う。
  if (path.startsWith('/works/'))
    return (
      <div
        aria-hidden
        style={{
          minHeight: '100vh',
          background: path.startsWith('/works/3d/') ? '#05070b' : undefined,
        }}
      />
    );
  // fixed のオーバーレイだけでは、読み込み中にフッターが画面上部へ移動する。
  return (
    <div style={{ minHeight: '100vh' }}>
      <Loading
        title={titles[path] ?? 'Home'}
        message="Loading..."
        background={path === '/' ? 'monochrome' : heading ? 'black' : 'purple'}
        heading={heading}
      />
    </div>
  );
}
