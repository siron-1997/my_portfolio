'use client';

import React, { type JSX, useState } from 'react';
import dynamic from 'next/dynamic';

import { PageHeader } from '@/components/common';
import Loading from '@/components/common/Loading';
import SceneBoundary from '@/components/common/SceneBoundary';
import Portal from '@/components/home/Portal';
import s from '@/styles/home.module.css';

const World = dynamic(
  () => import('@/components/home/World').then((mod) => mod.World),
  { ssr: false },
);

const HomeClient = React.memo((): JSX.Element => {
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
            <Loading title="Home" message="Loading..." background="black" />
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
    </>
  );
});

HomeClient.displayName = 'HomeClient';

export default HomeClient;
