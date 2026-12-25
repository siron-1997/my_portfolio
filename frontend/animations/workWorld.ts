import { gsap } from 'gsap';
import type { RefObject } from 'react';
import { type PerspectiveCamera, Vector3 } from 'three';

import {
  CAMERA_ARC_BIAS,
  CONTROLS_ANIMATION_DURATION,
  NAVIGATION_ANIMATION_DURATION,
  SECTION_ANIMATION_SCRUB,
} from '@/constants/workThreeD';
import type {
  CameraParams,
  WorkWorldSectionsCameraParams,
} from '@/types/world';
import {
  computeArcPosition,
  createTrackingRotation,
} from '@/utils/world/work/cameraArc';
import {
  mixRect,
  orientation,
  type scrollPath,
  showFrame,
} from '@/utils/world/work/framing';

type NavigationVisibleAnimationProps = {
  ref: RefObject<HTMLButtonElement | null>;
  isVisible: boolean;
};

export function journeyProgress(
  y: number,
  start: number,
  intro: number,
  end: number,
) {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  // Keep the Introduction pose steady around the Start button.
  return y <= intro
    ? clamp((y - start) / Math.max(1, (intro - start) * 0.85))
    : 1 + clamp((y - intro) / Math.max(1, end - intro));
}

// DOM heights are rounded to CSS pixels, but scrollY can be fractional.
export function atPageEnd(y: number, end: number) {
  return end > 0 && y >= end - 1;
}

type Journey = {
  invalidate: () => void;
  portal: HTMLElement;
  introduction: HTMLElement;
  controls: HTMLElement;
  camera: PerspectiveCamera;
  cameraParams: WorkWorldSectionsCameraParams;
  center: Vector3;
  radius: number;
  selected: boolean;
  first: ReturnType<typeof scrollPath>;
  second: ReturnType<typeof scrollPath>;
  setControls: (active: boolean) => void;
  setNavigationVisible: (visible: boolean) => void;
  setReady: (ready: boolean) => void;
};

export function sectionsAnimation({
  invalidate,
  portal,
  introduction,
  controls,
  camera,
  cameraParams,
  center,
  radius,
  selected,
  first,
  second,
  setControls,
  setNavigationVisible,
  setReady,
}: Journey) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { progress: 0, blend: 1 };
  const origin = camera.position.clone();
  const orientationAtScroll = camera.quaternion.clone();
  let switching = false;
  let introHeight = 0;
  let start = 0,
    intro = 0,
    controlsTop = 0,
    end = 0;
  let active: boolean | undefined;
  let visible: boolean | undefined;
  let motion: gsap.core.Animation | undefined;
  const measure = () => {
    const top = (el: HTMLElement) =>
      window.scrollY + el.getBoundingClientRect().top;
    start = top(portal.closest('figure') ?? portal);
    intro = top(introduction);
    introHeight = introduction.offsetHeight;
    controlsTop = top(controls);
    end =
      document.documentElement.scrollHeight -
      document.documentElement.clientHeight;
  };
  const render = () => {
    if (camera.userData.isLocked) return;
    invalidate();
    const { progress, blend } = state;
    if (progress <= 1) first(camera, progress);
    else second(camera, progress - 1);
    if (blend < 1) {
      const local = camera.position
        .sub(center)
        .applyQuaternion(camera.quaternion.clone().invert());
      camera.quaternion.slerp(orientationAtScroll, 1 - blend);
      local
        .lerp(origin, 1 - blend)
        .applyQuaternion(camera.quaternion)
        .add(center);
    }
  };
  let previousY = NaN;
  const sync = (immediate: boolean, select = false) => {
    if (camera.userData.isLocked) return;
    const y = window.scrollY;
    if (!immediate && previousY === y) return;
    previousY = y;
    const showNumbers = y >= controlsTop - 1;
    if (visible !== showNumbers) {
      visible = showNumbers;
      setNavigationVisible(visible);
    }
    const inControls = atPageEnd(y, end);
    introduction.toggleAttribute(
      'data-past-intro',
      y > intro + introHeight * 0.12,
    );
    if (active !== inControls) {
      active = inControls;
      setControls(active);
    }
    const target = journeyProgress(y, start, intro, end);
    motion?.kill();
    const finish = () => {
      switching = false;
      setReady(inControls);
    };
    if (select && inControls) {
      state.progress = target;
      switching = true;
      setReady(false);
      motion = animateCamera(
        camera,
        cameraParams.controls,
        center,
        radius,
        CONTROLS_ANIMATION_DURATION,
        finish,
        invalidate,
      );
    } else if (immediate || reduced) {
      state.progress = target;
      state.blend = 1;
      render();
      finish();
    } else {
      // If the user scrolls mid-switch, rejoin the scroll path from the
      // actual pose, without snapping to the previously selected destination.
      if (switching) {
        orientationAtScroll.copy(camera.quaternion);
        origin
          .copy(camera.position)
          .sub(center)
          .applyQuaternion(camera.quaternion.clone().invert());
        state.blend = 0;
        switching = false;
      }
      // One retargetable scrub for the entire page. No extra tween on entering Controls.
      motion = gsap.to(state, {
        progress: target,
        blend: 1,
        duration: SECTION_ANIMATION_SCRUB,
        ease: 'power2.out',
        onUpdate: render,
        onComplete: finish,
      });
    }
  };
  let pending = 0;
  const scroll = () => {
    if (!pending)
      pending = requestAnimationFrame(() => {
        pending = 0;
        sync(false);
      });
  };
  const resize = () => {
    measure();
    sync(true);
  };
  measure();
  sync(true, selected);
  window.addEventListener('scroll', scroll, { passive: true });
  window.addEventListener('resize', resize);
  const observer = new ResizeObserver(() => {
    const old = [start, intro, controlsTop, end];
    measure();
    if (old.some((v, i) => v !== [start, intro, controlsTop, end][i]))
      sync(true);
  });
  for (const el of [portal, introduction, controls, document.body])
    observer.observe(el);
  return () => {
    cancelAnimationFrame(pending);
    motion?.kill();
    observer.disconnect();
    introduction.removeAttribute('data-past-intro');
    window.removeEventListener('scroll', scroll);
    window.removeEventListener('resize', resize);
  };
}

export function animateCamera(
  camera: PerspectiveCamera,
  pose: CameraParams,
  center: Vector3,
  radius: number,
  duration: number,
  onComplete?: () => void,
  onFrame?: () => void,
) {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = camera.position.clone(),
    end = new Vector3().copy(pose.position);
  const q0 = camera.quaternion.clone(),
    q1 = orientation(pose);
  const forward = new Vector3(0, 0, -1).applyQuaternion(
    q0.clone().slerp(q1, 0.5),
  );
  const at = (t: number) =>
    computeArcPosition(start, end, center, t, radius, CAMERA_ARC_BIAS, forward);
  const rotate = createTrackingRotation(at, center, q0, q1);
  const startRect = camera.userData.frameRect ?? pose.frame?.rect;
  const progress = { value: 0 };
  return gsap.timeline().to(progress, {
    value: 1,
    duration: reduced ? 0.001 : duration,
    ease: 'power2.inOut',
    onUpdate() {
      onFrame?.();
      const t = progress.value;
      rotate(t, camera.quaternion);
      camera.position.copy(at(t));
      if (pose.frame)
        showFrame(camera, pose.frame, mixRect(startRect, pose.frame.rect, t));
    },
    onComplete,
  });
}

// Start は移動を伴わない。スクロール途中の構図もそのまま OrbitControls に渡す。
export function startOrbit(camera: PerspectiveCamera, center: Vector3) {
  const forward = camera.getWorldDirection(new Vector3());
  const depth = center.clone().sub(camera.position).dot(forward);
  return camera.position.clone().addScaledVector(forward, Math.max(depth, 0.1));
}
/**
 * ナビゲーション要素の表示/非表示アニメーションを実行する処理
 *
 * @param props - ナビゲーションの参照と状態
 * @returns {gsap.Context} 生成した GSAP コンテキスト
 */
export const navigationVisibleAnimation = ({
  ref,
  isVisible,
}: NavigationVisibleAnimationProps): gsap.Context => {
  return gsap.context(() => {
    const animate = gsap.timeline({ paused: true });

    /** ナビゲーションの表示が有効な場合、透明度を変更して表示 */
    if (isVisible) {
      animate.fromTo(
        ref.current!,
        { opacity: 0, display: 'block' },
        {
          opacity: 1,
          duration: NAVIGATION_ANIMATION_DURATION,
          ease: 'sine.out',
        },
      );
    } else {
      /** ナビゲーションの表示が無効な場合、透明度を変更して非表示 */
      animate.fromTo(
        ref.current!,
        { opacity: 1 },
        {
          opacity: 0,
          display: 'none',
          duration: NAVIGATION_ANIMATION_DURATION,
          ease: 'sine.out',
        },
      );
    }

    animate.play();
  }, ref);
};
