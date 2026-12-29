import { SITE_START_YEAR, SNS_LIST } from '@/constants/common';
import s from '@/styles/layout.module.css';

export default function SiteInfo({ compact = false }: { compact?: boolean }) {
  const year = new Date().getFullYear();
  const years = year === SITE_START_YEAR ? year : SITE_START_YEAR + '–' + year;

  return (
    <div className={s.info}>
      <div className={s.social}>
        {SNS_LIST.map(({ href, imageFilePath, alt }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            aria-label={compact ? alt : undefined}
          >
            <span
              aria-hidden="true"
              style={{ maskImage: 'url(' + imageFilePath + ')' }}
            />
            {!compact && alt}
          </a>
        ))}
      </div>
      <small>© {years} Junpei Oue</small>
    </div>
  );
}
