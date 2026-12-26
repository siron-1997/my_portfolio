'use client';

import React, { type JSX, useEffect } from 'react';
import Link from 'next/link';

import { portalAnimation } from '@/animations/home';
import { HOME_PORTAL_TITLE } from '@/constants/home';
import s from '@/styles/home.module.css';

type Props = {
  /** Portal セクションの参照 Ref */
  portalRef: React.RefObject<HTMLDivElement | null>;

  /** Canvas の準備状態フラグ */
  isCanvasReady: boolean;
  onStart?: () => void;
};

const Portal = React.memo(
  ({ portalRef, isCanvasReady, onStart }: Props): JSX.Element => {
    useEffect(() => {
      if (!portalRef.current || !isCanvasReady) return;

      /** Portal アニメーションを初期化 */
      const ctx = portalAnimation({
        title: portalRef.current.querySelector('#portal-title')!,
        portalRef: portalRef,
      });

      return () => {
        ctx.revert();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCanvasReady]);

    return (
      <div className={s.portal} ref={portalRef}>
        <section className={s.hero}>
          <p className={s.role}>
            Junpei Oue <span>/</span> Creative Developer &amp; 3D Artist
          </p>
          <h1 id="portal-title" tabIndex={-1}>
            {HOME_PORTAL_TITLE}
          </h1>
          <p className={s.lead}>
            彫刻で学んだ立体の見方を、
            <wbr />
            ブラウザで触れられる3D作品に。
          </p>
          <nav aria-label="作品とプロフィール">
            <Link href="/works">
              作品を見る <span aria-hidden="true">→</span>
            </Link>
            <Link href="/about">プロフィール</Link>
          </nav>
          {onStart && (
            <button type="button" className={s.startScene} onClick={onStart}>
              空を3Dで体験する
            </button>
          )}
          <Link className={s.sky} href="/works/symphony">
            この空と天気の関係を読む ↗
          </Link>
        </section>
      </div>
    );
  },
);

Portal.displayName = 'Portal';

export default Portal;
