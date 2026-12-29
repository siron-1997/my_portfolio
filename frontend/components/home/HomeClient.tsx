'use client';

import React, { type JSX, useState } from 'react';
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
  /** Canvas の準備状態フラグ */
  const [isCanvasReady, setIsCanvasReady] = useState<boolean>(false);

  return (
    <>
      <a className={s.skip} href="#works-title">
        3D演出をスキップして作品へ
      </a>
      <SceneBoundary
        ready={isCanvasReady}
        title="Symphony"
        fallback={
          <>
            <div className={s.world_container} data-scene-failed="">
              <div className={s.scenePreview} aria-hidden="true" />
            </div>
            <PageHeader
              figureClassName={s.intro}
              id="3d-page-header"
              figcaptionClassName={s.figcaption}
            >
              <Portal isCanvasReady={false} failed />
            </PageHeader>
          </>
        }
      >
        <div className={s.world_container}>
          {!isCanvasReady && (
            <div
              className={s.scenePreview}
              role="status"
              aria-label="風景を読み込んでいます"
            />
          )}
          {/* Home の 3D ワールド */}
          <World
            isCanvasReady={isCanvasReady}
            setIsCanvasReady={setIsCanvasReady}
          />
        </div>

        <PageHeader
          figureClassName={s.intro}
          id="3d-page-header"
          figcaptionClassName={s.figcaption}
        >
          <Portal isCanvasReady={isCanvasReady} />
        </PageHeader>
      </SceneBoundary>
      {/* 作品リスト */}
      <Works data={worksData} />
    </>
  );
});

HomeClient.displayName = 'HomeClient';

export default HomeClient;
