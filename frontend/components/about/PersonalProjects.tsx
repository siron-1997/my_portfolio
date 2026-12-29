import Link from 'next/link';

import s from '@/styles/about.module.css';
import type { PersonalProject } from '@/types/common';

type Props = { projects: readonly PersonalProject[] };

export default function PersonalProjects({ projects }: Props) {
  if (!projects.length) return null;
  return (
    <section className={s.projects}>
      <div className={s.projectsTitle}>
        <h2>個人開発</h2>
        <Link href="/works">
          Worksを見る
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M2 9h14m-6-6 6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
      </div>
      {projects.map(({ question, title, description, technology }) => (
        <div className={s.project} key={title} data-reveal="project">
          <h3>{question}</h3>
          <div>
            <strong>{title}</strong>
            <p>{description}</p>
            <p className={s.tech}>{technology}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
