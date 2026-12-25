'use client';

import React, { useCallback, useEffect, useRef } from 'react';

import { Typography } from '@mui/material';
import cn from 'classnames';
import type { Dispatch, JSX, RefObject } from 'react';

import { toggleButtonAnimation } from '@/animations/workThreeD';
import {
  WORK_THREE_D_TOGGLE_END_LABEL,
  WORK_THREE_D_TOGGLE_START_LABEL,
} from '@/constants/workThreeD';
import s from '@/styles/common/button/Toggle.module.css';
import { type ViewerStatus, type WorkThreeDAction } from '@/types/contexts';

type Props = {
  isLoading?: boolean;
  /** ビュワーモードの状態 */
  viewerStatus: ViewerStatus;

  /** トグルボタンの参照 Ref */
  toggleButtonRef: RefObject<HTMLDivElement | null>;

  /** work 個別ページの状態 (3D) を更新する関数 */
  dispatch: Dispatch<WorkThreeDAction>;
};

export const ToggleButton = React.memo(
  ({
    isLoading = false,
    viewerStatus,
    toggleButtonRef,
    dispatch,
  }: Props): JSX.Element => {
    /** トグルボタン背景の参照 Ref */
    const bgButtonRef = useRef<HTMLDivElement | null>(null);

    const startClassNames = cn(s.toggle_button, s.left);
    const endClassNames = cn(s.toggle_button, s.right);

    const restoreFocus = useRef(false);
    useEffect(() => {
      if (!restoreFocus.current) return;
      if (viewerStatus !== 'active' && viewerStatus !== 'passive') return;
      toggleButtonRef.current
        ?.querySelector<HTMLButtonElement>(
          viewerStatus === 'active' ? '#end' : '#start',
        )
        ?.focus({ preventScroll: true });
      restoreFocus.current = viewerStatus === 'active';
    }, [viewerStatus, toggleButtonRef]);

    /** テキストスタイル */
    const textStyle = {
      display: 'block',
      position: 'relative',
      fontSize: 20,
      lineHeight: 2,
      width: 130,
      height: 45,
      color: 'white',
      border: 0,
      background: 'transparent',
      cursor: 'pointer',
      '&:disabled': { cursor: 'default', opacity: 0.75 },
      '&:focus-visible': { outline: '3px solid #fff', outlineOffset: 3 },
    };

    /** 終了ボタンクリック時のハンドラ（即時 exiting に遷移してボタンを Start 側に戻す） */
    const handleEndClick = useCallback((): void => {
      if (viewerStatus !== 'active') return;
      dispatch({ type: 'SET_VIEWER_STATUS', payload: 'exiting' });
    }, [dispatch, viewerStatus]);

    useEffect(() => {
      if (!toggleButtonRef.current || !bgButtonRef.current) return;

      /** トグルボタンのアニメーションを初期化 */
      const ctx = toggleButtonAnimation({
        bgButton: bgButtonRef.current,
        ref: toggleButtonRef,
        viewerStatus,
      });

      return () => {
        ctx.revert();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- toggleButtonRef は Props から渡される安定参照のため除外
    }, [viewerStatus]);

    return (
      <div
        ref={toggleButtonRef}
        className={s.toggle}
        id="toggle-button"
        style={{ marginTop: viewerStatus !== 'passive' ? 'auto' : '0' }}
      >
        {/* 背景 */}
        <div className={s.bg} ref={bgButtonRef} />

        {/* 開始ボタン */}
        <div className={startClassNames}>
          <Typography
            id="start"
            disabled={isLoading || viewerStatus !== 'passive'}
            onClick={(event) => {
              restoreFocus.current = event.detail === 0;
              if (viewerStatus === 'passive')
                dispatch({ type: 'SET_VIEWER_STATUS', payload: 'entering' });
            }}
            component="button"
            type="button"
            sx={textStyle}
          >
            {WORK_THREE_D_TOGGLE_START_LABEL}
          </Typography>
        </div>

        {/* 終了ボタン */}
        <div className={endClassNames}>
          <Typography
            id="end"
            disabled={viewerStatus !== 'active'}
            component="button"
            type="button"
            sx={textStyle}
            onClick={handleEndClick}
          >
            {WORK_THREE_D_TOGGLE_END_LABEL}
          </Typography>
        </div>
      </div>
    );
  },
);

ToggleButton.displayName = 'ToggleButton';

export default ToggleButton;
