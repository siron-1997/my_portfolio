'use client';

import React, { useCallback, useLayoutEffect } from 'react';
import dynamic from 'next/dynamic';

import { useGLTF } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import type { Dispatch, JSX, RefObject } from 'react';
import { ACESFilmicToneMapping, PCFShadowMap } from 'three';

import { Leva } from '@/components/common/sceneDebug';
import Experience from '@/components/works/workThreeD/World/Experience';
import { IS_DEV } from '@/constants/common';
import { WORK_WORLD_MODEL_API_BASE_PATH } from '@/constants/workThreeD';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import s from '@/styles/workThreeD.module.css';
import { type WorkDetail } from '@/types/api';
import { type WorkControl } from '@/types/api';
import { type WorkThreeDAction, type WorkThreeDState } from '@/types/contexts';

/** r3f-perf は内部で useLayoutEffect + createRoot を使用するため SSR を無効化 */
const Perf = dynamic(() => import('r3f-perf').then((mod) => mod.Perf), {
  ssr: false,
});

export type Props = Omit<WorkThreeDState, 'isFingerVisible'> & {
  /** 表示する作品の詳細データ */
  content: WorkDetail;

  /** work 個別ページの状態 (3D) を更新する関数 */
  dispatch: Dispatch<WorkThreeDAction>;

  /** portal セクションの参照 Ref */
  portalRef: RefObject<HTMLElement | null>;

  /** introduction セクションの参照 Ref */
  introductionRef: RefObject<HTMLDivElement | null>;

  /** controls セクションの参照 Ref */
  controlsRef: RefObject<HTMLDivElement | null>;

  /** toggleButton の参照 Ref */
  toggleButtonRef: RefObject<HTMLDivElement | null>;

  /** GLB 数値順ソート済み Controls データを通知するコールバック */
  onControlsSorted: (sortedControls: WorkControl[]) => void;
};

const World = React.memo(
  ({
    content,
    isLoading,
    isInitialControl,
    isStartControls,
    viewerStatus,
    currentIndex,
    isCameraReady,
    dispatch,
    portalRef,
    introductionRef,
    controlsRef,
    toggleButtonRef,
    onControlsSorted,
  }: Props): JSX.Element => {
    const { hidden, maxDpr } = useSceneQuality();

    // 部屋と同時に機体の取得を始め、Model と同じ URL と設定でキャッシュを共有する。
    useLayoutEffect(() => {
      useGLTF.preload(`${WORK_WORLD_MODEL_API_BASE_PATH}${content.key}`, true);
    }, [content.key]);

    // Reserve the actual footer height even before it scrolls into view.
    useLayoutEffect(() => {
      const layer = controlsRef.current,
        footer = document.querySelector('body > footer');
      if (!layer || !footer) return;
      const sync = () =>
        layer.style.setProperty(
          '--footer-height',
          footer.getBoundingClientRect().height + 'px',
        );
      const observer = new ResizeObserver(sync);
      observer.observe(footer);
      sync();
      return () => observer.disconnect();
    }, [controlsRef]);
    /** ポインター操作開始時のコールバック */
    const handlePointerDown = useCallback((): void => {
      dispatch({ type: 'SET_FINGER_VISIBLE', payload: false });
    }, [dispatch]);

    return (
      <>
        {/** ページ遷移時の自動スクロールリセットをスキップさせないため空 div を配置 */}
        <div></div>

        {/** 開発環境のみ leva デバッグパネルを表示。ヘッダー高さ（最大 70px）分を下にオフセット */}
        <Leva
          hidden={!IS_DEV}
          collapsed
          titleBar={{ position: { x: 0, y: 70 } }}
        />

        <div className={s.portal} data-camera-layer>
          <div aria-hidden="true" className={s.cameraFrames}>
            {IS_DEV && <div data-frame-debug />}
          </div>
          <Canvas
            shadows={{ type: PCFShadowMap }}
            dpr={[1, maxDpr]}
            frameloop={
              hidden
                ? 'never'
                : IS_DEV ||
                    isLoading ||
                    viewerStatus !== 'passive' ||
                    isStartControls
                  ? 'always'
                  : 'demand'
            }
            gl={{
              antialias: true,
              toneMapping: ACESFilmicToneMapping,
              toneMappingExposure: 2,
              outputColorSpace: 'srgb',
            }}
            className={s.canvas}
            onMouseDown={handlePointerDown}
            onTouchStart={handlePointerDown}
          >
            {/** 開発環境のみパフォーマンスモニターを表示。ヘッダー高さ（最大 70px）分を下にオフセット */}
            {IS_DEV && <Perf position="top-left" style={{ top: '70px' }} />}

            <React.Suspense fallback={null}>
              <Experience
                content={content}
                isLoading={isLoading}
                isInitialControl={isInitialControl}
                isStartControls={isStartControls}
                viewerStatus={viewerStatus}
                currentIndex={currentIndex}
                isCameraReady={isCameraReady}
                dispatch={dispatch}
                portalRef={portalRef}
                introductionRef={introductionRef}
                controlsRef={controlsRef}
                toggleButtonRef={toggleButtonRef}
                onControlsSorted={onControlsSorted}
              />
            </React.Suspense>
          </Canvas>
        </div>
      </>
    );
  },
);

World.displayName = 'World';

export default World;
