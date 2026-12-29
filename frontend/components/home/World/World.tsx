'use client';

import React, {
  type Dispatch,
  type JSX,
  type SetStateAction,
  Suspense,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';

import { Canvas } from '@react-three/fiber';
import axios from 'axios';
import { ReinhardToneMapping } from 'three';

import {
  debugPanel,
  LevaPanel,
  useCreateStore,
} from '@/components/home/World/debug';
import Experience from '@/components/home/World/Experience';
import Rain from '@/components/home/World/modules/Rain';
import { DEFAULT_COORDINATES, IS_DEV } from '@/constants/common';
import {
  HOME_WORLD_CAMERA_FAR,
  HOME_WORLD_CAMERA_FOV,
  HOME_WORLD_CAMERA_NEAR,
  HOME_WORLD_WEATHER_FETCH_INTERVAL_MS,
} from '@/constants/home';
import { useGeolocation } from '@/hooks';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import s from '@/styles/home.module.css';
import { type SceneWeather } from '@/types/api';
import { type TimePoint } from '@/types/api';

type Props = {
  /** Canvas の準備状態フラグ */
  isCanvasReady: boolean;

  /** Canvas の準備状態を更新する関数 */
  setIsCanvasReady: Dispatch<SetStateAction<boolean>>;
};

/** r3f-perf は内部で useLayoutEffect + createRoot を使用するため SSR を無効化 */
const Perf = dynamic(() => import('r3f-perf').then((mod) => mod.Perf), {
  ssr: false,
});

function SceneReady({ setReady }: { setReady: Props['setIsCanvasReady'] }) {
  useEffect(() => {
    setReady(true);
  }, [setReady]);
  return null;
}

const World = React.memo(
  ({ isCanvasReady, setIsCanvasReady }: Props): JSX.Element => {
    const { hidden, maxDpr, reduced, compact } = useSceneQuality();
    /** 現在の天気データ */
    const [currentWeatherData, setCurrentWeatherData] =
      useState<SceneWeather | null>(null);

    /** デバッグ上書き後の天気データの状態 */
    const [effectiveWeatherData, setEffectiveWeatherData] =
      useState<SceneWeather | null>(null);

    /** 雨の非表示と、スクラブ完了後の連続描画停止は別々に判定する。 */
    const [cameraSettled, setCameraSettled] = useState(false);
    const [isInsideRoom, setIsInsideRoom] = useState<boolean>(false);

    /** 時間帯（デフォルトは夜） */
    const [timePoint, setTimePoint] = useState<TimePoint>('night');

    /** 位置情報取得フック */
    const { coordinates, isPermissionHandled } =
      useGeolocation(DEFAULT_COORDINATES);

    /** Leva のストアを作成 */
    const levaStore = useCreateStore();

    /** デバッグ上書き後の天気データの状態を更新するコールバック */
    const handleEffectiveWeatherDataChange = useCallback(
      (data: SceneWeather | null) => setEffectiveWeatherData(data),
      [],
    );

    /** カメラが扉を通過した際の屋内状態変化コールバック */
    const handleInsideRoomChange = useCallback(
      (isInside: boolean) => setIsInsideRoom(isInside),
      [],
    );

    /** 現在の天気情報を取得する処理 */
    const [weatherDisabled, setWeatherDisabled] = useState(false);
    const fetchCurrentWeatherData = useCallback(
      async (signal: AbortSignal): Promise<void> => {
        try {
          const res = await axios.post(
            '/api/getCurrentWeather',
            {
              latitude: coordinates.latitude,
              longitude: coordinates.longitude,
            },
            { timeout: 8000, signal },
          );
          /** 取得に成功したとき */
          if (signal.aborted) return;
          if (res.status === 204) {
            setWeatherDisabled(true);
            return;
          }
          if (res.data.success) {
            setCurrentWeatherData(res.data.data.data);
            setTimePoint(res.data.data.timePoint);
          } else {
            /** 取得に失敗したとき */
            if (IS_DEV) console.error('API response error:', res.data.message);
          }
        } catch (error) {
          if (signal.aborted) return;
          /** 取得中にエラーが発生した場合の処理 */
          if (IS_DEV) console.error('current weather data error', error);
        }
      },
      [coordinates.latitude, coordinates.longitude],
    );

    useEffect(() => {
      /** 位置情報の共有操作が完了していない場合は取得を中断 */
      if (!isPermissionHandled || weatherDisabled) return;
      const controller = new AbortController();
      let lastRequest = 0;
      let timer: number | undefined;
      const refresh = () => {
        window.clearTimeout(timer);
        if (document.hidden) return;
        const now = Date.now();
        if (now - lastRequest >= HOME_WORLD_WEATHER_FETCH_INTERVAL_MS) {
          lastRequest = now;
          void fetchCurrentWeatherData(controller.signal);
        }
        timer = window.setTimeout(
          refresh,
          HOME_WORLD_WEATHER_FETCH_INTERVAL_MS - (now - lastRequest),
        );
      };
      document.addEventListener('visibilitychange', refresh);
      refresh();
      return () => {
        controller.abort();
        document.removeEventListener('visibilitychange', refresh);
        window.clearTimeout(timer);
      };
    }, [isPermissionHandled, weatherDisabled, fetchCurrentWeatherData]);

    const panel = debugPanel();
    const showDebug = IS_DEV && panel !== '0';
    const frameloop = hidden ? 'never' : cameraSettled ? 'demand' : 'always';
    // 位置情報や天気を待たず、既定の空で描画を開始する。
    return (
      <>
        {/** 開発環境のみ Leva デバッグパネルを表示。ヘッダー高さ分を下にオフセット */}
        {IS_DEV &&
          showDebug &&
          createPortal(
            <LevaPanel
              collapsed={panel !== 'lightning' && panel !== 'rain'}
              store={levaStore}
              titleBar={{
                title: '季節・時間・天候',
                position: { x: 0, y: 70 },
              }}
              theme={{
                colors: {
                  elevation1: '#202126',
                  elevation2: '#101115',
                  elevation3: '#303136',
                  accent1: '#585a61',
                  accent2: '#bfc0c4',
                  accent3: '#ffffff',
                  highlight1: '#888a90',
                  highlight2: '#c5c6ca',
                  highlight3: '#ffffff',
                },
                fonts: { mono: 'system-ui, sans-serif' },
                fontSizes: { root: '12px' },
                sizes: {
                  rootWidth: 'min(380px, 90vw)',
                  controlWidth: '186px',
                  rowHeight: '26px',
                },
              }}
            />,
            document.body,
          )}

        <div
          className={s.home_world}
          data-frameloop={IS_DEV ? frameloop : undefined}
        >
          <Canvas
            dpr={[1, maxDpr]}
            frameloop={frameloop}
            gl={{
              antialias: true,
              toneMapping: ReinhardToneMapping,
              alpha: true,
            }}
            camera={{
              fov: HOME_WORLD_CAMERA_FOV,
              near: HOME_WORLD_CAMERA_NEAR,
              far: HOME_WORLD_CAMERA_FAR,
            }}
            className={s.canvas}
          >
            {/* 停止中に休止した計測器を、森へ戻って連続描画するときに再初期化する。 */}
            {IS_DEV && showDebug && (
              <Perf
                key={frameloop}
                position="top-left"
                style={{ top: '70px', position: 'fixed', zIndex: 9999 }}
              />
            )}

            <Suspense fallback={null}>
              <SceneReady setReady={setIsCanvasReady} />
              <Experience
                reduced={reduced}
                currentWeatherData={currentWeatherData}
                timePoint={timePoint}
                latitude={coordinates.latitude}
                levaStore={levaStore}
                onEffectiveWeatherDataChange={handleEffectiveWeatherDataChange}
                onCameraSettledChange={setCameraSettled}
                onInsideRoomChange={handleInsideRoomChange}
              />
            </Suspense>
          </Canvas>

          {/* 雨 - メイン Canvas 初期化後にマウントし、Leva パネル内の制御グループが最下部に表示されることを保証する */}
          {isCanvasReady && !hidden && !reduced && (
            <Rain
              compact={compact}
              currentWeatherData={effectiveWeatherData ?? currentWeatherData}
              levaStore={levaStore}
              isInsideRoom={isInsideRoom}
            />
          )}
        </div>
      </>
    );
  },
);

World.displayName = 'World';

export default World;
