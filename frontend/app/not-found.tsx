import Link from 'next/link';

import s from '@/styles/notFound.module.css';

export const metadata = { title: 'ページが見つかりません' };

/** 書体の読み込みに左右されず同じ太さで見せるため、「4」も図形で描く。 */
function Four() {
  return (
    <svg className={s.four} viewBox="0 0 1064 1456" aria-hidden="true">
      <path
        d="M899 912h165v226H899v318H611v-318H16L0 964 608 0h291Zm-612 0h324V380Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}

/** 数字とリングは装飾にし、読み上げでは「404」を一度だけ伝える。 */
function ErrorCode() {
  return (
    <p>
      <span className={s.sr_only}>404</span>
      <span className={s.digits} aria-hidden="true">
        <Four />
        <svg
          className={s.ring}
          viewBox="0 0 100 100"
          fill="none"
          aria-hidden="true"
        >
          <g strokeWidth="14" transform="rotate(-90 50 50)">
            <circle cx="50" cy="50" r="43" stroke="#33296b" />
            <circle
              className={s.arc}
              cx="50"
              cy="50"
              r="43"
              stroke="currentColor"
              pathLength="100"
            />
          </g>
          <path
            className={s.arrow}
            d="M40 50h20m-8-8 8 8-8 8"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <Four />
      </span>
    </p>
  );
}

/** 移動先のラベルに添える矢印。 */
function Arrow() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="M4 12h16m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function NotFound() {
  return (
    <section className={s.message}>
      <ErrorCode />
      <div>
        <h1>
          ページが
          <wbr />
          見つかりません
        </h1>
        <p>
          お探しのページは移動したか、まだ公開されていない可能性があります。
        </p>
        <nav aria-label="移動先">
          <Link href="/works">
            作品一覧へ
            <Arrow />
          </Link>
          <Link href="/">
            ホームへ
            <Arrow />
          </Link>
        </nav>
      </div>
    </section>
  );
}
