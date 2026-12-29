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
      const portal = portalRef.current;
      if (!portal) return;
      const update = () => {
        const offset = window.scrollY / window.innerHeight;
        portal.style.opacity = String(
          Math.min(1, Math.max(0, (0.43 - offset) / 0.35)),
        );
        portal.style.visibility = offset >= 0.43 ? 'hidden' : 'visible';
      };
      update();
      window.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      /** Portal アニメーションを初期化 */
      const ctx =
        isCanvasReady &&
        portalAnimation({
          title: portal.querySelector('#portal-title')!,
          portalRef: portalRef,
        });

      return () => {
        window.removeEventListener('scroll', update);
        window.removeEventListener('resize', update);
        if (ctx) ctx.revert();
      };
    }, [isCanvasReady, portalRef]);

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
            <Link href="/works/symphony">この空と天気の関係を読む ↗</Link>
          </nav>
        </section>
        {onStart && (
          <button className={s.startScene} type="button" onClick={onStart}>
            空を3Dで体験する
          </button>
        )}
        {!onStart && (
          <div className={s.hint} aria-hidden="true">
            スクロールして扉へ
            <span />
          </div>
        )}
      </div>
    );
  },
);

Portal.displayName = 'Portal';

export default Portal;
