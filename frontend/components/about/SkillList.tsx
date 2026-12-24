'use client';

import React, { type JSX, useEffect, useRef } from 'react';
import Image from 'next/image';

import { Typography } from '@mui/material';
import cn from 'classnames';

import { skillsListAnimation } from '@/animations/about';
import { SKILLS } from '@/constants/about';
import s from '@/styles/about.module.css';

const SkillsList = React.memo((): JSX.Element => {
  /** スキルリストのコンテナ要素の参照 Ref */
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;

    /** スキルリストのアニメーションを初期化 */
    const ctx = skillsListAnimation({
      skillList: ref.current.querySelectorAll(
        '.skills-list-container',
      ) as NodeListOf<Element>,
      ref,
    });

    return () => {
      ctx.revert();
    };
  }, []);

  return (
    <div className={s.skills_list} ref={ref}>
      {SKILLS.map(({ title, skills }) => (
        <div key={title} className="skills-list-container">
          <Typography component="h3" variant="h3">
            {title}
          </Typography>
          <ul className={cn(s.skill_list, 'skill-list')}>
            {skills.map((item) => (
              <li key={item.name} className={s.skill}>
                <Image
                  src={item.image}
                  alt=""
                  width={44}
                  height={44}
                  className={s.image}
                />
                <div className={s.txt}>
                  <span>{item.name}</span>
                  <p>{item.year}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
});

SkillsList.displayName = 'SkillsList';

export default SkillsList;
