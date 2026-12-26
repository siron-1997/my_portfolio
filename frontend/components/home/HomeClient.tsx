'use client';

import React, { type JSX, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

import { PageHeader } from '@/components/common';
import SceneBoundary from '@/components/common/SceneBoundary';
import Portal from '@/components/home/Portal';
import Works from '@/components/home/Works';
import type { WorkCard } from '@/services/portfolio';
import s from '@/styles/home.module.css';

const World = dynamic(
  () => import('@/components/home/World').then((mod) => mod.World),
  { ssr: false },
);

type Props = {
  /** 作品のサマリーリスト */
  worksData: WorkCard[];
};

const HomeClient = React.memo(({ worksData }: Props): JSX.Element => {
  /** portal 要素の参照 Ref */
  const ref = useRef<HTMLDivElement | null>(null);

  /** Canvas の準備状態フラグ */
  const [isCanvasReady, setIsCanvasReady] = useState<boolean>(false);

  const manual = useRef(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean };
      }
    ).connection;
    if (
      !connection?.saveData &&
      !window.matchMedia('(max-width: 767px), (prefers-reduced-motion: reduce)')
        .matches
    ) {
      // デスクトップは従来どおり自動再生。小画面や省通信時は本人の操作を待つ。
      const frame = requestAnimationFrame(() => setActive(true));
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  useEffect(() => {
    if (active && manual.current) {
      ref.current?.querySelector('h1')?.focus({ preventScroll: true });
    }
  }, [active]);

  return (
    <>
      <a className={s.skip} href="#works-title">
        3D演出をスキップして作品へ
      </a>
      <SceneBoundary
        key={active ? 'scene' : 'preview'}
        ready={!active || isCanvasReady}
        title="Symphony"
        description="天候や時間に応じて変化する3D空間です。"
      >
        <div className={s.world_container}>
          {!isCanvasReady && (
            <div
              className={s.scenePreview}
              role={active ? 'status' : undefined}
              aria-label={active ? '風景を読み込んでいます' : undefined}
            />
          )}
          {/* Home の 3D ワールド */}
          {active && (
            <World
              portalRef={ref}
              isCanvasReady={isCanvasReady}
              setIsCanvasReady={setIsCanvasReady}
            />
          )}
        </div>

        <PageHeader id="3d-page-header" figcaptionClassName={s.figcaption}>
          <Portal
            portalRef={ref}
            isCanvasReady={isCanvasReady}
            onStart={
              active
                ? undefined
                : () => {
                    manual.current = true;
                    setActive(true);
                  }
            }
          />
        </PageHeader>
      </SceneBoundary>
      {/* 作品リスト */}
      <Works data={worksData} compact={!active} />
    </>
  );
});

HomeClient.displayName = 'HomeClient';

export default HomeClient;
