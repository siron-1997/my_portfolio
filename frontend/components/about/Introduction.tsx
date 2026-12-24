'use client';

import React, { type JSX, useEffect, useRef } from 'react';
import Link from 'next/link';

import { Typography } from '@mui/material';

import { introductionAnimation } from '@/animations/about';
import { ABOUT_INTRODUCTION_SECTION_ID, INTRODUCTION } from '@/constants/about';
import s from '@/styles/about.module.css';

const Introduction = React.memo((): JSX.Element => {
  /** 紹介セクションの参照 Ref */
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;

    /** 紹介セクションのアニメーションコンテキスト */
    const ctx = introductionAnimation({
      section: ref.current.querySelector(
        `#${ABOUT_INTRODUCTION_SECTION_ID}`,
      ) as HTMLElement,
      ref,
    });

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <div className={s.introduction} ref={ref}>
      <section className={s.profile_text} id={ABOUT_INTRODUCTION_SECTION_ID}>
        {/** 紹介タイトル */}
        <Typography component="h2" variant="h3">
          {INTRODUCTION.title}
        </Typography>

        {/** 紹介説明 */}
        <Typography component="p" variant="p">
          {INTRODUCTION.description}
        </Typography>
        <h3 className={s.specialties}>制作と仕事</h3>
        <dl className={s.projects}>
          <dt>立体造形・3DCG</dt>
          <dd>
            <Link href="/works/rc-plane-2">RC Plane 2 ↗</Link>
            　Blenderで機体の可動部とカメラを設計し、Three.jsで動きを再生。
          </dd>
          <dt>Web表現</dt>
          <dd>
            <Link href="/works/symphony">Symphony ↗</Link>
            　気象データとスクロールを、空の色や視点の変化に反映。
          </dd>
          <dt>業務アプリ開発</dt>
          <dd>
            Python、FastAPI、Streamlitでタスクや進捗を管理するBIツールを開発。テストからAWSへのデプロイまで担当。
          </dd>
        </dl>
      </section>
    </div>
  );
});

Introduction.displayName = 'Introduction';

export default Introduction;
