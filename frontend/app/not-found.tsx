import Link from 'next/link';

import s from '@/styles/notFound.module.css';

export const metadata = { title: 'ページが見つかりません' };

export default function NotFound() {
  return (
    <section className={s.message}>
      <p className={s.code}>404</p>
      <h1>ページが見つかりません</h1>
      <p>お探しのページは移動したか、まだ公開されていない可能性があります。</p>
      <nav aria-label="移動先">
        <Link href="/works">作品一覧へ</Link>
        <Link href="/">ホームへ</Link>
      </nav>
    </section>
  );
}
