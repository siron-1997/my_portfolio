import Link from 'next/link';

import s from '@/styles/notFound.module.css';

export const metadata = { title: 'ページが見つかりません' };

/** 数字とリングは装飾にし、読み上げでは「404」を一度だけ伝える。 */
function ErrorCode() {
  return (
    <p>
      <span className={s.sr_only}>404</span>
      <span className={s.digits} aria-hidden="true">
        <span>4</span>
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
        <span>4</span>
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
