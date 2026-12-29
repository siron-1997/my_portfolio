'use client';

import React, { type JSX, useEffect, useRef } from 'react';
import Link from 'next/link';

import { portalAnimation } from '@/animations/home';
import { HOME_PORTAL_TITLE } from '@/constants/home';
import s from '@/styles/home.module.css';

type Props = {
  /** Canvas の準備状態フラグ */
  isCanvasReady: boolean;

  /** 3Dを表示できず、静止画に切り替えたとき true */
  failed?: boolean;
};

const Portal = React.memo(({ isCanvasReady, failed }: Props): JSX.Element => {
  const portalRef = useRef<HTMLDivElement>(null);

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
        portalRef,
      });

    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      if (ctx) ctx.revert();
    };
  }, [isCanvasReady]);

  return (
    <div className={s.portal} ref={portalRef}>
      <section className={s.hero}>
        <p className={s.role}>
          Junpei Oue <span>/</span> Creative Developer &amp; 3D Artist
        </p>
        <h1 id="portal-title">{HOME_PORTAL_TITLE}</h1>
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
      {failed ? (
        <div className={s.notice}>
          <p role="alert">
            3Dを表示できないため、静止画でご覧いただいています。
          </p>
          <button type="button" onClick={() => window.location.reload()}>
            再読み込み
          </button>
        </div>
      ) : (
        <div className={s.hint} aria-hidden="true">
          スクロールして扉へ
          <span />
        </div>
      )}
    </div>
  );
});

Portal.displayName = 'Portal';

export default Portal;
