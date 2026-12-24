'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

import type { JSX, RefObject } from 'react';

import { portalAnimation } from '@/animations/workThreeD';
import s from '@/styles/notes.module.css';
import { type WorkDetail } from '@/types/api';

type Props = {
  /** 表示する作品の詳細データ */
  content: WorkDetail;

  /** Portal セクションの参照 Ref */
  portalRef: RefObject<HTMLElement | null>;
};

const Portal = React.memo(({ content, portalRef }: Props): JSX.Element => {
  useEffect(() => {
    if (!portalRef.current) return;

    /** ポータルアニメーションの初期化 */
    const ctx = portalAnimation({
      portal: portalRef.current,
      ref: portalRef,
    });

    return () => {
      ctx.revert();
    };
  }, [portalRef]);

  return (
    <>
      <div data-frame="portal" aria-hidden="true" />
      <section ref={portalRef} id="model-viewer">
        <h1>{content.title}</h1>
        <p>{content.description}</p>
        {content.slug === '3d/rc_plane' && (
          <Link className={s.noteLink} href="/works/rc-plane-2">
            制作ノートを読む ↗
          </Link>
        )}
      </section>
    </>
  );
});

Portal.displayName = 'Portal';

export default Portal;
