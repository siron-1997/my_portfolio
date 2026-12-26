import Image from 'next/image';
import Link from 'next/link';

import s from '@/styles/notes.module.css';

const notes = {
  plane: {
    title: 'RC Plane 2',
    label: 'Interactive model',
    english:
      'Rotate the aircraft to inspect its wing profile. In Controls, select the landing gear or ailerons to see how each part moves. Use the arrow keys to rotate, Home to reset and Escape to exit.',
    image: '/test/images/rc_plane.png',
    alt: 'RC Plane 2 の機体',
    lead: '飛行機はどうやって傾くのか。機体を一周したら、翼の後ろで動く小さな板に注目してください。',
    action: '3Dモデルを操作する',
    href: '/works/3d/rc_plane',
    tools: 'Blender / Three.js / GSAP',
    role: '機体の造形・可動部のアニメーション・3Dビューアの実装',
    sections: [
      [
        '機体をつくる',
        'コンセプトRC飛行機の輪郭は、見る方向によって大きく変わります。まずは翼を真横から眺めてみてください。次に視点を下へ回すと、胴体の中に車輪を収めるための空間が見えてきます。',
      ],
      [
        '動きを部品ごとに分ける',
        'Blenderで左右のエルロンや脚を別々に動かせるようにし、動きと機体の形をひとつのGLBファイルにまとめました。ブラウザでは、選んだ部位に対応するアニメーションをThree.jsで再生します。',
      ],
      [
        '視点もモデルに収める',
        '機体のどこをどの角度から見せるかは、モデルの中でカメラと注視点を配置して決めました。画面幅に応じて構図を選び、部位を切り替えるときは機体を見ながらカメラを移動させます。',
      ],
      [
        '全体と細部を行き来する',
        'Startで自由に回転させ、Endで元の画面に戻ります。さらに下のControlsでは、灯火、エルロン、着陸装置、エレベーター、ラダーの5か所を選べます。左右の翼が逆向きに動く様子を見比べてみてください。',
      ],
    ],
  },
  sky: {
    title: 'Symphony',
    label: 'Weather & WebGL',
    english:
      'Scroll toward the door and step inside. The sky responds to local weather and time when location access is enabled. You can explore the scene without sharing your location.',
    image: '/images/symphony.svg',
    alt: '星空と水面の間に浮かぶ扉のイメージイラスト',
    lead: '同じ扉に向かう道も、訪れる場所と時間によって空の色が変わります。',
    action: 'トップで体験する',
    href: '/',
    tools: 'Next.js / React Three Fiber / OpenWeather / GSAP',
    role: '空間設計・気象データの連携・スクロール演出',
    sections: [
      [
        '扉に近づく',
        'トップページをゆっくりスクロールすると、カメラが風景の中を進みます。扉が開いた瞬間から、部屋に入るまでの視点の高さと、外の景色が見える範囲に注目してください。',
      ],
      [
        '空を描く',
        '現在地の利用を許可すると、緯度と経度をもとにOpenWeatherから天気を取得します。現地の時間帯から空の色と光を決め、天気や雲量に応じて雲、霧、雨などの表現を組み合わせています。',
      ],
      [
        '屋外と屋内をつなぐ',
        'GSAPでスクロール量にカメラの位置と扉の開きを対応させました。雨の日は、扉を通り抜けるところで手前の雨を消し、屋内に入ったことが分かるようにしています。',
      ],
      [
        '天気を待たずに始める',
        '最初は既定の夜空を表示します。位置情報を許可しなくても扉を通り抜け、作品一覧まで進めます。天気を取得できない場合にも、同じ操作で楽しめます。',
      ],
    ],
  },
};

export default function ProjectNotes({
  project,
}: {
  project: keyof typeof notes;
}) {
  const item = notes[project];
  return (
    <article className={s.article}>
      <Link className={s.back} href="/works">
        ← Works
      </Link>
      <header className={s.cover}>
        <div>
          <p className={s.label}>{item.label}</p>
          <h1>{item.title}</h1>
          <p className={s.lead}>{item.lead}</p>
          <Link className={s.action} href={item.href}>
            {item.action} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <Image
          priority
          src={item.image}
          alt={item.alt}
          width={800}
          height={600}
          sizes="(max-width: 850px) min(89vw, 640px), min(42vw, 517px)"
        />
      </header>
      <details lang="en">
        <summary>English overview</summary>
        <p>{item.english}</p>
      </details>
      <dl className={s.facts}>
        <div>
          <dt>担当範囲</dt>
          <dd>{item.role}</dd>
        </div>
        <div>
          <dt>制作環境</dt>
          <dd>{item.tools}</dd>
        </div>
      </dl>
      {item.sections.map(([title, body], i) => (
        <section className={s.chapter} key={title}>
          <h2>
            <span>0{i + 1}</span>
            {title}
          </h2>
          <p>{body}</p>
        </section>
      ))}
      <footer className={s.links}>
        <Link className={s.noteLink} href={item.href}>
          {item.action} →
        </Link>
        <Link
          className={s.noteLink}
          href={project === 'sky' ? '/works/rc-plane-2' : '/works/symphony'}
        >
          {project === 'sky' ? '前の作品' : '次の作品'}　
          {project === 'sky' ? 'RC Plane 2' : 'Symphony'} ↗
        </Link>
      </footer>
    </article>
  );
}
