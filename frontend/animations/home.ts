import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type React from 'react';
import type { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import { type Group, Material, MathUtils, type Mesh } from 'three';

import {
  IS_DEV,
  POWER2_OUT_OPACITY_LEFT_MOVE,
  POWER2_OUT_OPACITY_TOP_MOVE,
} from '@/constants/common';
import { getScrollTriggerOption } from '@/utils';

gsap.registerPlugin(ScrollTrigger);

type PortalAnimationProps = {
  /** Portal のタイトル要素 */
  title: HTMLHeadingElement;

  /** Portal セクションの参照 Ref */
  portalRef: React.RefObject<HTMLDivElement | null>;
};

type WorksAnimationProps = {
  /** Works 見出し要素 */
  title: HTMLHeadingElement;

  /** カードコンテナ要素 */
  cards: HTMLDivElement;

  /** Works セクションの参照 Ref */
  worksRef: React.RefObject<HTMLElement | null>;
};

type RigCameraAnimationProps = {
  /** アニメーション開始カメラ座標 */
  startPosition: Vector3;

  /** アニメーション中間カメラ座標 */
  midPosition: Vector3;

  /** アニメーション終了カメラ座標 */
  endPosition: Vector3;

  /** スクロールトリガーの基準要素 */
  portal: HTMLDivElement;

  /** ドアグループ */
  door: Group;

  /** 部屋メッシュ */
  room: Mesh;

  /** カメラリグ格納グループの参照 Ref */
  ref: React.RefObject<Group | null>;

  /** カメラ */
  camera: OrthographicCamera | PerspectiveCamera;

  /** ドア開閉アニメーション開始スクロール位置（%単位の数値） */
  doorAnimStart: number;

  /** ドア開閉アニメーション終了スクロール位置（%単位の数値） */
  doorAnimEnd: number;

  /** カメラと扉の両方が終端に到達したら連続描画を停止する */
  onCameraSettledChange: (settled: boolean) => void;

  /** 連続描画を止めた端末でも、スクロールに合わせて再描画する。 */
  invalidate: () => void;
  /** ドアの角度に応じて屋外の天候エフェクトを止める */
  onInsideRoomChange?: (isInside: boolean) => void;

  /** 雨を非表示にするドアの回転角しきい値（°） */
  doorHideRainThresholdDeg: number;
};

/**
 * Portal アニメーションの初期化処理
 * 紹介文に重ならない距離でタイトルをフェードインする。
 *
 * @returns {gsap.Context} GSAP コンテキスト
 */
export const portalAnimation = ({
  title,
  portalRef,
}: PortalAnimationProps): gsap.Context => {
  return gsap.context(() => {
    gsap.fromTo(
      title,
      { y: 8, opacity: 0.75 },
      {
        ...POWER2_OUT_OPACITY_TOP_MOVE.to,
        duration: 0.6,
      },
    );
  }, portalRef);
};

/**
 * Works アニメーションの初期化処理
 * ページ表示時にタイトルが上から、カードコンテナが左右交互にフェードインするアニメーションを設定する。
 *
 * @returns {gsap.Context} GSAP コンテキスト
 */
export const worksAnimation = ({
  title,
  cards,
  worksRef,
}: WorksAnimationProps): gsap.Context => {
  return gsap.context(() => {
    /* タイトル */
    gsap.fromTo(title, POWER2_OUT_OPACITY_TOP_MOVE.from, {
      ...POWER2_OUT_OPACITY_TOP_MOVE.to,
      ...getScrollTriggerOption({
        element: worksRef.current!,
        start: 'top bottom',
      }),
    });
    /* カードコンテナー */
    gsap.fromTo(cards, POWER2_OUT_OPACITY_LEFT_MOVE.from, {
      ...POWER2_OUT_OPACITY_LEFT_MOVE.to,
      ...getScrollTriggerOption({
        element: cards,
        start: '20% bottom',
        delay: 0.8,
      }),
    });
  });
};

/**
 * カメラリグのアニメーション初期化処理
 * スクロールに応じてカメラが移動し、ドアが開閉するアニメーションを設定する。
 *
 * @returns {gsap.Context} GSAP コンテキスト
 */
export const rigCameraAnimation = ({
  startPosition,
  midPosition,
  endPosition,
  portal,
  door,
  room,
  ref,
  camera,
  doorAnimStart,
  doorAnimEnd,
  onCameraSettledChange,
  invalidate,
  onInsideRoomChange,
  doorHideRainThresholdDeg,
}: RigCameraAnimationProps): gsap.Context => {
  return gsap.context(() => {
    /** 直前の屋内状態を保持し、変化時のみコールバックを呼び出す */
    let isCurrentlyInside: boolean | undefined;
    let settled: boolean | undefined;
    const syncCamera = () => {
      invalidate();
      const done = cameraTl.progress() === 1 && doorTl.progress() === 1;
      if (done !== settled) {
        settled = done;
        onCameraSettledChange(done);
      }
    };

    const handleDoorUpdate = () => {
      /** 雨を非表示にするドアの回転角しきい値（ラジアン） */
      const thresholdRad = MathUtils.degToRad(doorHideRainThresholdDeg);

      // 途中位置での再読み込みやリサイズでも、現在の扉の角度を反映する。
      if (room.material instanceof Material)
        room.material.opacity = door.rotation.y > 0 ? 1 : 0;

      /** 扉の回転角がしきい値を超えたときのみ屋内外状態の切り替えを通知する */
      const nowInside = door.rotation.y >= thresholdRad;
      if (nowInside !== isCurrentlyInside) {
        isCurrentlyInside = nowInside;
        onInsideRoomChange?.(nowInside);
      }
    };

    /** カメラ位置アニメーション */
    const cameraTl = gsap.timeline({
      scrollTrigger: {
        trigger: portal,
        start: 'top',
        markers: IS_DEV,
        scrub: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? true
          : 0.7,
        toggleActions: 'play pause resume pause',
      },
      defaults: {
        duration: 0.7,
        ease: 'power2.out',
      },
    });

    cameraTl
      .fromTo(camera.position, { ...startPosition }, { ...midPosition })
      .to(camera.position, { ...endPosition });

    /** ドア開閉アニメーション */
    const doorTl = gsap
      .timeline({
        scrollTrigger: {
          trigger: portal,
          start: `${doorAnimStart}%`,
          end: `${doorAnimEnd}%`,
          markers: IS_DEV,
          scrub: true,
          toggleActions: 'play pause resume pause',
        },
      })
      .to(door.rotation, {
        y: MathUtils.degToRad(100),
        onUpdate: handleDoorUpdate,
      });
    doorTl.eventCallback('onUpdate', syncCamera);
    cameraTl.eventCallback('onUpdate', syncCamera);
    syncCamera();
    handleDoorUpdate();
  }, ref);
};
