'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { PerspectiveCamera as CustomPerspectiveCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { Dispatch, JSX, RefObject, SetStateAction } from 'react';
import type { PerspectiveCamera } from 'three';
import { Box3, Sphere, Spherical, Vector3 } from 'three';

import {
  animateCamera,
  sectionsAnimation,
  startOrbit,
} from '@/animations/workWorld';
import type { WorldProps } from '@/components/works/workThreeD/World';
import { BREAK_POINTS } from '@/constants/common';
import {
  VIEWER_TOGGLE_END_DURATION,
  WORK_WORLD_FLOOR_PLANE_REGEX,
  WORK_WORLD_ORBIT_CONTROLS,
} from '@/constants/workThreeD';
import { useCameraFrames } from '@/hooks/useCameraFrames';
import type { WorkControl } from '@/types/api';
import { type ModelChildren } from '@/types/world';
import {
  fitPosition,
  framePose,
  modelCorners,
  orientation,
  type Rect,
  scrollPath,
  showFrame,
} from '@/utils/world/work/framing';
import {
  generateControlsCameraConfigs,
  getSectionsCameraParams,
} from '@/utils/world/work/getCameraParams';

type Props = Omit<WorldProps, 'isLoading' | 'isCameraReady'> & {
  /** カメラの参照 Ref */
  cameraRef: RefObject<PerspectiveCamera | null>;

  /** ナビゲーションの表示フラグの状態 */
  setIsNavigationVisible: Dispatch<SetStateAction<boolean>>;

  /** モデルの子要素リスト */
  modelChildren: ModelChildren;

  /**
   * GLB 数値順にソートされた Controls データを通知するコールバック。
   * Controls セクションのカメラ設定が確定したタイミングで一度だけ呼ばれる。
   */
  onControlsSorted: (sortedControls: WorkControl[]) => void;
};

const CustomCamera = React.memo(
  ({
    cameraRef,
    setIsNavigationVisible,
    modelChildren,
    content,
    portalRef,
    introductionRef,
    controlsRef,

    viewerStatus,
    currentIndex,
    dispatch,
    onControlsSorted,
  }: Props): JSX.Element => {
    const { width, height } = useThree((state) => state.size);
    const invalidate = useThree((state) => state.invalidate);
    const gl = useThree((state) => state.gl);
    const controls = useThree((state) => state.controls);
    const fov =
      width < BREAK_POINTS.XS ? 50 : width < BREAK_POINTS.SM ? 45 : 26.9915;
    const layout = useCameraFrames(gl.domElement, width, height);
    const points = useMemo(() => modelCorners(modelChildren), [modelChildren]);
    const { section, configs, sortedControls } = useMemo(() => {
      const section = getSectionsCameraParams(modelChildren, width);
      const { configs, sortedControls } = generateControlsCameraConfigs(
        modelChildren,
        width,
        content.controls ?? [],
      );
      if (!layout || !points.length)
        return { section, configs, sortedControls };
      const { frames, debug } = layout;
      const frame = (rect: Rect) => ({
        rect,
        points,
        width,
        height,
        fov,
        debug,
      });
      for (const key of Object.keys(section) as (keyof typeof section)[])
        section[key] = framePose(section[key], frame(frames[key]));
      return {
        section,
        configs: configs.map((pose) => framePose(pose, frame(frames.controls))),
        sortedControls,
      };
    }, [layout, points, modelChildren, width, height, fov, content.controls]);
    const { center, radius } = useMemo(() => {
      const bounds = new Box3();
      for (const child of modelChildren)
        if (!WORK_WORLD_FLOOR_PLANE_REGEX.test(child.name))
          bounds.expandByObject(child);
      const marker = modelChildren.find((c) => c.name === 'Cam_Target_Sec2_0');
      const sphere = bounds.getBoundingSphere(new Sphere());
      const center = marker?.getWorldPosition(new Vector3()) ?? sphere.center;
      return {
        center,
        radius:
          sphere.radius > 0
            ? sphere.radius + center.distanceTo(sphere.center)
            : 1,
      };
    }, [modelChildren]);
    const ready = !!layout && points.length > 0 && width > 0 && height > 0;
    const paths = useMemo(
      () => ({
        first: scrollPath(section.portal, section.introduction),
        second: (configs.length ? configs : [section.controls]).map((pose) =>
          scrollPath(section.introduction, pose),
        ),
      }),
      [section, configs],
    );
    const initialized = useRef(false);
    const previousIndex = useRef(currentIndex);
    const orbitStart = useRef<{
      position: Vector3;
      target: Vector3;
      width: number;
      height: number;
    } | null>(null);
    const viewing = viewerStatus !== 'passive';

    useLayoutEffect(() => {
      if (ready) onControlsSorted(sortedControls);
    }, [ready, onControlsSorted, sortedControls]);

    useLayoutEffect(() => {
      const camera = cameraRef.current;
      if (
        !ready ||
        !camera ||
        !portalRef.current ||
        !introductionRef.current ||
        !controlsRef.current
      )
        return;
      if (viewing) return;
      const selected = previousIndex.current !== currentIndex;
      previousIndex.current = currentIndex;
      const cleanup = sectionsAnimation({
        invalidate,
        portal: portalRef.current,
        introduction: introductionRef.current,
        controls: controlsRef.current,
        camera,
        cameraParams: {
          ...section,
          controls: configs[currentIndex] ?? section.controls,
        },
        center,
        radius,
        selected,
        first: paths.first,
        second: paths.second[currentIndex] ?? paths.second[0],
        setNavigationVisible: setIsNavigationVisible,
        setControls: (active) => {
          dispatch({ type: 'SET_START_CONTROLS', payload: active });
        },
        setReady: (value) =>
          dispatch({ type: 'SET_CAMERA_READY', payload: value }),
      });
      // 初回のスクロール位置に対応する視点が同期された後に表示・操作を解放する。
      if (!initialized.current) {
        initialized.current = true;
        dispatch({ type: 'SET_LOADING', payload: false });
      }
      return cleanup;
    }, [
      invalidate,
      ready,
      viewing,
      section,
      configs,
      paths,
      currentIndex,
      center,
      radius,
      cameraRef,
      portalRef,
      introductionRef,
      controlsRef,
      setIsNavigationVisible,
      dispatch,
    ]);
    // ロックの寿命はアニメーション単体ではなくビューア全体に合わせる。
    useLayoutEffect(() => {
      const camera = cameraRef.current;
      if (!viewing || !camera) return;
      const { body, documentElement: html } = document;
      const prev = [html.style.overflow, body.style.overflow];
      camera.userData.isLocked = true;
      html.style.overflow = body.style.overflow = 'hidden';
      return () => {
        camera.userData.isLocked = false;
        orbitStart.current = null;
        [html.style.overflow, body.style.overflow] = prev;
      };
    }, [viewing, cameraRef]);

    useLayoutEffect(() => {
      const camera = cameraRef.current,
        intro = introductionRef.current;
      if (!ready || !camera || !intro || viewerStatus === 'passive') return;
      window.scrollTo({
        top: intro.getBoundingClientRect().top + window.scrollY,
        behavior: 'instant',
      });
      if (viewerStatus === 'entering') {
        dispatch({ type: 'SET_VIEWER_STATUS', payload: 'active' });
        return;
      }
      if (viewerStatus === 'active') {
        const orbit = controls as unknown as {
          target: Vector3;
          update: () => void;
          enableDamping: boolean;
        } | null;
        if (!orbit) return;
        const frame = section.introduction.frame;
        // Keep the exact Start radius and pivot during manual rotation.
        if (!orbitStart.current) {
          orbit.target.copy(startOrbit(camera, center));
          orbitStart.current = {
            position: camera.position.clone(),
            target: orbit.target.clone(),
            width,
            height,
          };
        } else if (frame) {
          const home = orbitStart.current;
          if (home.width !== width || home.height !== height) {
            // Reframe only on resize, keeping the user's current viewing angle.
            const angle = camera.quaternion.clone();
            camera.position.copy(section.introduction.position);
            camera.quaternion.copy(orientation(section.introduction));
            home.position.copy(camera.position);
            home.target.copy(startOrbit(camera, center));
            home.width = width;
            home.height = height;
            camera.quaternion.copy(angle);
            camera.position.copy(fitPosition(frame, angle));
            orbit.target.copy(startOrbit(camera, center));
          }
          showFrame(camera, frame);
        }
        orbit.update();

        const onKey = (event: KeyboardEvent) => {
          if (
            event.altKey ||
            event.metaKey ||
            event.ctrlKey ||
            (event.target instanceof HTMLElement &&
              (event.target.isContentEditable ||
                event.target.matches('input, textarea, select')))
          )
            return;
          const angles = new Spherical().setFromVector3(
            camera.position.clone().sub(orbit.target),
          );
          const step = Math.PI / 24;
          switch (event.key) {
            case 'ArrowLeft':
              angles.theta -= step;
              break;
            case 'ArrowRight':
              angles.theta += step;
              break;
            case 'ArrowUp':
              angles.phi -= step;
              break;
            case 'ArrowDown':
              angles.phi += step;
              break;
            case 'Home':
              event.preventDefault();
              if (orbitStart.current) {
                const damping = orbit.enableDamping;
                orbit.enableDamping = false;
                orbit.update();
                orbit.enableDamping = damping;
                camera.position.copy(orbitStart.current.position);
                orbit.target.copy(orbitStart.current.target);
                orbit.update();
              }
              return;
            case 'Escape':
              dispatch({ type: 'SET_VIEWER_STATUS', payload: 'exiting' });
              return;
            default:
              return;
          }
          event.preventDefault();
          dispatch({ type: 'SET_FINGER_VISIBLE', payload: false });
          angles.phi = Math.max(
            0.01,
            Math.min(
              angles.phi,
              (WORK_WORLD_ORBIT_CONTROLS.maxPolarAngleDeg * Math.PI) / 180,
            ),
          );
          camera.position.setFromSpherical(angles).add(orbit.target);
          orbit.update();
        };
        window.addEventListener('keydown', onKey);
        return () => {
          window.removeEventListener('keydown', onKey);

          // 次の Start に直前のドラッグの慣性を持ち越さない。
          const damping = orbit.enableDamping;
          orbit.enableDamping = false;
          orbit.update();
          orbit.enableDamping = damping;
        };
      }
      const tween = animateCamera(
        camera,
        section.introduction,
        center,
        radius,
        VIEWER_TOGGLE_END_DURATION,
        () => dispatch({ type: 'SET_VIEWER_STATUS', payload: 'passive' }),
      );
      return () => {
        tween.kill();
      };
    }, [
      ready,
      section,
      viewerStatus,
      cameraRef,
      introductionRef,
      center,
      radius,
      fov,
      width,
      height,
      controls,
      dispatch,
    ]);

    useEffect(() => {
      gl.domElement.style.zIndex = viewerStatus === 'active' ? '200' : '20';
    }, [gl, viewerStatus]);
    return (
      <CustomPerspectiveCamera
        ref={cameraRef}
        name="my-camera"
        fov={fov}
        near={0.1}
        far={200}
        makeDefault
        onUpdate={(c) => c.updateProjectionMatrix()}
      />
    );
  },
);
CustomCamera.displayName = 'CustomCamera';
export default CustomCamera;
