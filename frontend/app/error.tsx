'use client';

import Link from 'next/link';

import s from '@/styles/notFound.module.css';

/** 通信やサーバーの不調で表示できない場合も、サイト内から移動できるようにする。 */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <section className={s.message}>
      <title>Junpei Oue | ページを表示できません</title>
      <svg
        className={s.failure}
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="43" stroke="#33296b" strokeWidth="14" />
        <circle
          cx="50"
          cy="50"
          r="43"
          stroke="currentColor"
          strokeWidth="14"
          pathLength="100"
          strokeDasharray="75 25"
          transform="rotate(-90 50 50)"
        />
        <path d="M50 34v20m0 8v5" stroke="white" strokeWidth="5" />
      </svg>
      <div>
        <h1>
          ページを
          <wbr />
          表示できません
        </h1>
        <p role="alert">
          一時的な不具合が起きています。時間をおいてから、もう一度お試しください。
        </p>
        <nav aria-label="次の操作">
          <button type="button" onClick={() => retry()}>
            もう一度試す
          </button>
          <Link href="/works">作品一覧へ</Link>
        </nav>
      </div>
    </section>
  );
}
