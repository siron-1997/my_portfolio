'use client';

import React, { useCallback, useEffect } from 'react';
import Link from 'next/link';

import { List, Typography } from '@mui/material';
import cn from 'classnames';
import type { Dispatch, JSX, RefObject } from 'react';

import { controlsAnimation } from '@/animations/workThreeD';
import { Container } from '@/components/common';
import ControlItems from '@/components/works/workThreeD/ControlItems';
import { APP_THEME_COLORS } from '@/constants/colors';
import { BREAK_POINTS } from '@/constants/common';
import { useWindowSize } from '@/hooks';
import s from '@/styles/workThreeD.module.css';
import { type WorkControl, type WorkDetail } from '@/types/api';
import { type WorkThreeDAction } from '@/types/contexts';

type Props = {
  /** 表示する作品の詳細データ */
  content: WorkDetail;

  /** GLB 数値順にソート済みの Controls データリスト */
  controls: WorkControl[];

  /** Controls セクションのルート要素の ref */
  controlsRef: RefObject<HTMLDivElement | null>;

  /** 現在選択中のコントロールインデックス */
  currentIndex: number;

  /** 3Dモデルのロード中フラグ */
  isLoading: boolean;
  disabled: boolean;

  /** work 個別ページの状態 (3D) を更新する関数 */
  dispatch: Dispatch<WorkThreeDAction>;
};

const Controls = React.memo(
  ({
    content,
    controls,
    controlsRef,
    currentIndex,
    isLoading,
    disabled,
    dispatch,
  }: Props): JSX.Element => {
    /** ウィンドウ幅の取得 */
    const { width, height } = useWindowSize();
    const desktop = width >= BREAK_POINTS.SM && height >= 700;

    const rootClassNames = cn('root_container', s.controls);

    /** コントロール項目のクリックハンドラ */
    const handleClick = useCallback(
      (index: number): void => {
        dispatch({ type: 'NAVIGATE_TO', payload: index });
      },
      [dispatch],
    );

    useEffect(() => {
      if (
        isLoading ||
        !controlsRef.current ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return;

      /** Controls セクションのアニメーションを初期化 */
      const ctx = controlsAnimation({
        section: controlsRef.current.querySelector('section')!,
        listPC: controlsRef.current.querySelector('#contents-pc')!,
        listMB: controlsRef.current.querySelector('#contents-mb')!,
        ref: controlsRef,
      });

      return () => {
        ctx.revert();
      };
    }, [controlsRef, isLoading, desktop]);

    return (
      <div
        className={rootClassNames}
        id="controls"
        tabIndex={-1}
        ref={controlsRef}
      >
        <Container>
          <div data-panel={desktop ? 'list' : 'carousel'}>
            <div data-frame="controls" aria-hidden="true" />
            <section className={s.work_shadow}>
              {/* タイトル */}
              <Typography component="h2" variant="h2">
                {content.controls_title}
              </Typography>

              {/* 説明文 */}
              <Typography component="p" variant="p" sx={{ maxWidth: 650 }}>
                {content.controls_description}
              </Typography>
              {content.slug === '3d/rc_plane' && (
                <nav aria-label="作品の移動">
                  <Link className={s.nextProject} href="/works/rc-plane-2">
                    ← 制作ノート
                  </Link>
                  {'　'}
                  <Link className={s.nextProject} href="/works/symphony">
                    次の作品 Symphony →
                  </Link>
                </nav>
              )}
            </section>

            {/* 一覧を表示できる画面 */}
            <div
              id="contents-pc"
              className={s.controls_contents_pc}
              style={{ display: desktop ? 'flex' : 'none' }}
            >
              <List disablePadding>
                {controls.map((item: WorkControl, i: number) => (
                  <ControlItems
                    disabled={disabled}
                    key={i}
                    index={i}
                    selected={currentIndex === i}
                    title={item.title}
                    description={item.description}
                    className={`${s.control_list} ${currentIndex === i && s.current}`}
                    onClick={handleClick}
                  />
                ))}
              </List>
            </div>

            {/* 小型・低い画面 */}
            <div
              id="contents-mb"
              className={s.controls_contents_mb}
              style={{ display: desktop ? 'none' : 'flex' }}
            >
              <List disablePadding id="controls-mb-text" aria-live="polite">
                {controls.map((item: WorkControl, i: number) => (
                  <ControlItems
                    disabled={disabled}
                    key={i}
                    index={i}
                    selected={currentIndex === i}
                    title={item.title}
                    description={item.description}
                    className={`${s.control_list} ${s.work_shadow} ${currentIndex === i && s.current}`}
                    style={{
                      visibility: currentIndex === i ? 'visible' : 'hidden',
                    }}
                    onClick={handleClick}
                  />
                ))}
              </List>

              {/* カルーセル */}
              <List
                sx={{
                  display: 'flex',
                  gap: 'clamp(2px, 1vw, 12px)',
                  margin: '0 auto',
                  padding: '2px 0',
                }}
                id="controls-mb-carousel"
              >
                {controls.map((item, i: number) => (
                  <li key={item.animation_name}>
                    <Typography
                      component="button"
                      type="button"
                      aria-label={item.title}
                      disabled={disabled}
                      aria-pressed={currentIndex === i}
                      sx={{
                        width: 44,
                        height: 44,
                        border: 0,
                        display: 'block',
                        position: 'relative',
                        background: 'transparent',
                        '&::after': {
                          content: '""',
                          display: 'block',
                          height: 7,
                          borderRadius: 0.2,
                          bgcolor:
                            currentIndex === i
                              ? APP_THEME_COLORS.navigation
                              : APP_THEME_COLORS.text.dark,
                          opacity: currentIndex === i ? 1 : 0.35,
                        },
                        cursor: 'pointer',
                      }}
                      onClick={() => handleClick(i)}
                    />
                  </li>
                ))}
              </List>
            </div>
          </div>
        </Container>
      </div>
    );
  },
);

Controls.displayName = 'Controls';

export default Controls;
