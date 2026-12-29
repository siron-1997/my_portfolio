import Image from 'next/image';

import { SKILLS } from '@/constants/about';
import s from '@/styles/about.module.css';

const percentage = (years: number) => Math.min(100, (years / 5) * 100) + '%';

export default function SkillList() {
  return (
    <div className={s.skills}>
      {SKILLS.map(({ title, skills }) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {skills.map(({ name, image, year, years, maxYears }, i) => (
              <li
                key={name}
                data-reveal="skill"
                style={{ animationDelay: i * 40 + 'ms' }}
              >
                <Image src={image} alt="" width={28} height={28} />
                <span className={s.skillName}>{name}</span>
                <span className={s.meter} aria-hidden="true">
                  {maxYears !== undefined && (
                    <span style={{ width: percentage(maxYears) }} />
                  )}
                  <span style={{ width: percentage(years) }} />
                </span>
                <span className={s.duration}>{year}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
