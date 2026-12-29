'use client';

import '@/styles/aboutTransitions.css';

import { useLayoutEffect, useRef } from 'react';
import { useServerInsertedHTML } from 'next/navigation';

import { animateAbout } from '@/animations/about';
import { CAREER_HISTORIES, PERSONAL_PROJECTS } from '@/constants/about';
import s from '@/styles/about.module.css';
import type { CareerHistory as History, PersonalProject } from '@/types/common';

import CareerHistory from './CareerHistory';
import Introduction from './Introduction';
import PersonalProjects from './PersonalProjects';
import SkillList from './SkillList';

type Props = {
  histories?: readonly History[];
  projects?: readonly PersonalProject[];
};

export default function About({
  histories = CAREER_HISTORIES,
  projects = PERSONAL_PROJECTS,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  // 直接開いた場合も、写真が一瞬表示されてから消えないよう描画前に開始する。
  // React の起動を待たずに終わる CSS アニメーションだけを有効にする。
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return (
      <script>{'document.documentElement.dataset.aboutIntro = ""'}</script>
    );
  });
  useLayoutEffect(() => {
    if (!root.current) return;
    const cleanup = animateAbout(root.current);
    // 初期表示の指定を外す前に引き継ぎ、輪を描き直さない。
    delete document.documentElement.dataset.aboutIntro;
    return cleanup;
  }, [histories, projects]);

  return (
    <div className={s.about} ref={root}>
      <div className={s.inner}>
        <Introduction />
        <CareerHistory histories={histories} />
        <PersonalProjects projects={projects} />
        <SkillList />
      </div>
    </div>
  );
}
