'use client';

import { usePathname } from 'next/navigation';

import { Loading } from '@/components/common';

export default function LoadingPage() {
  const path = usePathname();
  if (path === '/works' || path.startsWith('/works/'))
    return <div aria-hidden style={{ minHeight: '100vh' }} />;
  // fixed のオーバーレイだけでは、読み込み中にフッターが画面上部へ移動する。
  return (
    <div style={{ minHeight: '100vh' }}>
      <Loading isLoading />
    </div>
  );
}
