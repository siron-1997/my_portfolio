import s from '@/styles/about.module.css';
import type { CareerHistory as History } from '@/types/common';

type Props = { histories: readonly History[] };

export default function CareerHistory({ histories }: Props) {
  return (
    <ol className={s.timeline} aria-label="経歴">
      {histories.map(({ year, current, title, description, jobs }) => (
        <li
          key={year}
          className={s.milestone}
          data-milestone=""
          data-current={current}
        >
          <span aria-hidden="true" className={s.dot} data-dot="" />
          <h2>
            <span className={s.year}>
              {year}
              {current && <small>～現在</small>}
            </span>
            <span data-reveal="heading">{title}</span>
          </h2>
          <p data-reveal="description">{description}</p>
          {jobs.length > 0 && (
            <ul className={s.jobs}>
              {jobs.map((job) => (
                <li key={job.title} data-reveal="job">
                  <span>{job.period}</span>
                  <h3>{job.title}</h3>
                  <p>{job.description}</p>
                  <p className={s.tech}>{job.technology}</p>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
