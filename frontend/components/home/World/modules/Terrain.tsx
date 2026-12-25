'use client';

import React, {
  type JSX,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Mesh, MeshStandardMaterial, type ShaderMaterial } from 'three';

import {
  buttonGroup,
  useControls,
  type useCreateStore,
} from '@/components/home/World/debug';
import { TIME_POINT_ENV_COLORS, WORLD_COLOR_PALETTE } from '@/constants/colors';
import { DRACO_DECODER_PATH, IS_DEV } from '@/constants/common';
import {
  DEFAULT_WEATHER,
  ENV_MAP_MODEL_TYPE_MODEL,
  HOME_WORLD_DEBUG_RIVER_CONTROLS,
  HOME_WORLD_SCENE_NAME_TERRAIN,
  HOME_WORLD_TERRAIN_MODEL_PATH,
  HOME_WORLD_TERRAIN_RIVER_NODE_NAME,
  WEATHER_CATEGORY_THICK_CLOUD,
  WEATHER_CATEGORY_THIN_CLOUD,
  WEATHER_TYPES,
} from '@/constants/home';
import { type SceneWeather, type TimePoint } from '@/types/api';
import { getEnvMapIntensity, getWeatherCategory } from '@/utils/world';
import { createRiverMaterial, riverCoordinates } from '@/utils/world/river';
import { createTerrain } from '@/utils/world/terrain';

type Props = {
  compact: boolean;
  /** シーンに反映する天候データ */
  currentWeatherData: SceneWeather | null;

  /** 時間帯（朝昼晩） */
  timePoint: TimePoint;

  /** Leva ストア */
  levaStore: ReturnType<typeof useCreateStore>;
};

const Model = React.memo(
  ({
    compact,
    currentWeatherData,
    timePoint,
    levaStore,
  }: Props): JSX.Element => {
    /** 水面マテリアルへの参照 Ref */
    const riverMaterial = useRef<ShaderMaterial | null>(null);

    /** Three.js のシーンを取得 */
    const threeScene = useThree((state) => state.scene);

    /** 地形モデルを読み込む */
    const { scene: source } = useGLTF(HOME_WORLD_TERRAIN_MODEL_PATH, true);
    const { scene: modelScene, dispose } = useMemo(
      () => createTerrain(source),
      [source],
    );
    useEffect(() => dispose, [dispose]);

    /** 天気情報リスト（API 成功時は取得値、未取得・失敗時はデフォルト値） */
    const weather = currentWeatherData?.weather ?? DEFAULT_WEATHER;

    /** デフォルト値 */
    const defaults = {
      color: WORLD_COLOR_PALETTE.riverWater,
      distortionScale: HOME_WORLD_DEBUG_RIVER_CONTROLS.distortionScale.value,
      flowSpeed: HOME_WORLD_DEBUG_RIVER_CONTROLS.flowSpeed.value,
    };

    /** 川水面コントロール（開発環境デバッグ用） */
    const { debugColor, debugDistortionScale, debugFlowSpeed } = useControls(
      '川',
      {
        debugColor: {
          ...HOME_WORLD_DEBUG_RIVER_CONTROLS.color,
          value: defaults.color,
        },
        debugDistortionScale: {
          ...HOME_WORLD_DEBUG_RIVER_CONTROLS.distortionScale,
          value: defaults.distortionScale,
        },
        debugFlowSpeed: {
          ...HOME_WORLD_DEBUG_RIVER_CONTROLS.flowSpeed,
          value: defaults.flowSpeed,
        },
        _riverReset: buttonGroup({
          リセット: () =>
            levaStore?.set(
              {
                '川.debugColor': defaults.color,
                '川.debugDistortionScale': defaults.distortionScale,
                '川.debugFlowSpeed': defaults.flowSpeed,
              },
              false,
            ),
        }),
      },
      { collapsed: true },
      { store: levaStore },
    );

    /** 川水面の色 */
    const riverColor = IS_DEV ? debugColor : defaults.color;

    /** 川水面のディストーションスケール */
    const riverDistortionScale = IS_DEV
      ? debugDistortionScale
      : defaults.distortionScale;

    /** 川水面の流速 */
    const riverFlowSpeed = IS_DEV ? debugFlowSpeed : defaults.flowSpeed;

    /** 現在の天気を取得 */
    const currentWeather = weather.find((w) => WEATHER_TYPES.includes(w.main));

    /** 川水面の空の反射色（天気カテゴリ・時間帯から算出） */
    const riverSkyColor = useMemo<string>(() => {
      const c = TIME_POINT_ENV_COLORS[timePoint];
      const category = getWeatherCategory(currentWeather?.description ?? '');
      if (category === WEATHER_CATEGORY_THICK_CLOUD) return c.thickCloud;
      if (category === WEATHER_CATEGORY_THIN_CLOUD) return c.thinCloud;
      return c.clearSky;
    }, [currentWeather, timePoint]);

    // GLB キャッシュは変更を残さず、天候の変化では水面を作り直さない。
    useLayoutEffect(() => {
      const mesh = modelScene.getObjectByName(
        HOME_WORLD_TERRAIN_RIVER_NODE_NAME,
      );
      if (!(mesh instanceof Mesh)) return;
      const original = mesh.geometry;
      const previous = mesh.material;
      const geometry = original.clone();
      geometry.setAttribute('uv', riverCoordinates(original));
      const material = createRiverMaterial();
      mesh.geometry = geometry;
      mesh.material = material;
      riverMaterial.current = material;
      return () => {
        mesh.geometry = original;
        mesh.material = previous;
        riverMaterial.current = null;
        material.dispose();
        geometry.dispose();
      };
    }, [modelScene]);

    useLayoutEffect(() => {
      const uniforms = riverMaterial.current?.uniforms;
      if (!uniforms) return;
      uniforms.compact.value = compact;
      uniforms.waterColor.value.set(riverColor);
      uniforms.skyColor.value.set(riverSkyColor);
      uniforms.strength.value = riverDistortionScale / 25;
      uniforms.daylight.value =
        timePoint === 'night' ? 0.28 : timePoint === 'evening' ? 0.6 : 1;
    }, [
      compact,
      modelScene,
      riverColor,
      riverSkyColor,
      riverDistortionScale,
      timePoint,
    ]);

    /** 環境光の強度を取得 */
    const envMapIntensity = useMemo(
      () =>
        getEnvMapIntensity(
          currentWeather!,
          timePoint,
          ENV_MAP_MODEL_TYPE_MODEL,
        ),
      [currentWeather, timePoint],
    );

    useFrame((_, delta) => {
      if (!riverMaterial.current) return;
      const uniforms = riverMaterial.current.uniforms;
      const dt = Math.min(delta, 0.1);
      uniforms.travel.value += dt * riverFlowSpeed;
      uniforms.rippleTime.value += dt * 1.6;
    });

    useEffect(() => {
      modelScene.traverse((object) => {
        if (
          object instanceof Mesh &&
          object.material instanceof MeshStandardMaterial
        ) {
          if (object.material.envMap !== threeScene.environment) {
            object.material.envMap = threeScene.environment;
            object.material.needsUpdate = true;
          }
          object.material.envMapIntensity = envMapIntensity;
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
    }, [modelScene, threeScene.environment, envMapIntensity]);

    return (
      <group renderOrder={0} name={HOME_WORLD_SCENE_NAME_TERRAIN}>
        <primitive object={modelScene} />
      </group>
    );
  },
);

Model.displayName = 'Model';

useGLTF.setDecoderPath(DRACO_DECODER_PATH);
useGLTF.preload(HOME_WORLD_TERRAIN_MODEL_PATH, true);

export default Model;
