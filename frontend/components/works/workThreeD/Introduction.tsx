'use client';

import React, { useEffect } from 'react';

import { Typography } from '@mui/material';
import cn from 'classnames';
import type { Dispatch, JSX, RefObject } from 'react';

import { introductionAnimation } from '@/animations/workThreeD';
import { Container } from '@/components/common';
import FingerPress from '@/components/works/workThreeD/FingerPress';
import ToggleButton from '@/components/works/workThreeD/ToggleButton';
import s from '@/styles/workThreeD.module.css';
import { type WorkDetail } from '@/types/api';
import { type ViewerStatus, type WorkThreeDAction } from '@/types/contexts';

type Props = {
  /** 表示する作品の詳細データ */
  content: WorkDetail;

  /** Introduction セクションの参照 Ref */
  introductionRef: RefObject<HTMLDivElement | null>;

  /** 3Dモデルのロード中フラグ */
  isLoading: boolean;

  /** ビュワーモードの状態 */
  viewerStatus: ViewerStatus;

  /** 指アイコン表示フラグ */
  isFingerVisible: boolean;

  /** トグルボタンの参照 Ref */
  toggleButtonRef: RefObject<HTMLDivElement | null>;

  /** work 個別ページの状態 (3D) を更新する関数 */
  dispatch: Dispatch<WorkThreeDAction>;
};

const Introduction = React.memo(
  ({
    content,
    introductionRef,
    isLoading,
    viewerStatus,
    isFingerVisible,
    toggleButtonRef,
    dispatch,
  }: Props): JSX.Element => {
    const classNames = cn('root_container', s.introduction, {
      [s.not_active]: viewerStatus === 'passive',
    });

    useEffect(() => {
      if (isLoading || !introductionRef.current) return;

      /** イントロダクションアニメーションの初期化 */
      const ctx = introductionAnimation({
        section: introductionRef.current.querySelector('section')!,
        ref: introductionRef,
      });

      return () => {
        ctx.revert();
      };
    }, [isLoading, introductionRef]);

    return (
      <div className={classNames} id="introduction" ref={introductionRef}>
        <Container style={{ position: 'relative', height: '100%' }}>
          <section>
            {/** タイトル */}
            <Typography component="h2" variant="h2">
              {content.introduction_title}
            </Typography>

            {/** 説明文 */}
            <Typography component="p" variant="p" sx={{ maxWidth: 650 }}>
              {content.introduction_description}
              <small className={s.hint}>
                Start で開始。ドラッグ・矢印キーで回転、Home で視点を戻し、End
                または Esc で終了。
              </small>
            </Typography>

            <div data-frame="introduction" aria-hidden="true" />
            {/** 操作ガイド */}
            <FingerPress
              isFingerVisible={isFingerVisible}
              viewerStatus={viewerStatus}
              dispatch={dispatch}
            />

            {/** トグルボタン */}
            <ToggleButton
              isLoading={isLoading}
              viewerStatus={viewerStatus}
              toggleButtonRef={toggleButtonRef}
              dispatch={dispatch}
            />
          </section>
        </Container>
      </div>
    );
  },
);

Introduction.displayName = 'Introduction';

export default Introduction;
