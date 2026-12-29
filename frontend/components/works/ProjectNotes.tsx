import Image from 'next/image';
import Link from 'next/link';

import s from '@/styles/notes.module.css';

const notes = {
  polarizer: {
    title: 'AR400 Polarizer Mount',
    label: 'Interactive model',
    english:
      'Explore the five layers of a magnetic polarizer mount for the AR400 ring flash. Drag the divider to compare a simulated reflection with and without polarization. You can also disassemble the mount, attach it to the flash and inspect it from any angle.',
    image: '/images/ar400.webp',
    alt: '枠と透明な板の間に偏光フィルムを収める5層構造',
    lead: '壺の模様に重なる、白い輪の映り込み。偏光フィルターで写り方がどう変わるかを、同じ構図で見比べられます。',
    action: '3Dモデルを操作する',
    href: '/works/3d/ar400',
    tools: 'Blender / Three.js / Next.js',
    role: '偏光フィルターの3D表現・分解と装着のアニメーション・比較ビューアの実装',
    sections: [
      [
        '模様と映り込みを見比べる',
        '壺の赤と緑の帯を横切るように、左右の比較線を動かしてみてください。同じ模様の上で反射が変わる様子を追えます。比較画像は実写素材をもとに、フィルターの効果をCGで再現したものです。',
      ],
      [
        '光の向きを見せる',
        'リングフラッシュの前に置いたフィルムと、カメラのレンズ側で回す偏光板を分けて描きました。色の違う波は、光の揺れる向きを説明するための模式図です。レンズ側の板を回すと、左上の小さな像も変わります。',
      ],
      [
        '薄いフィルムを支える',
        '厚さ0.2mmの偏光フィルムを、1mmのアクリル板2枚で挟み、さらに前後の枠で支えます。5層を一枚ずつ離し、縁に寄ることで、完成すると見えにくい厚みの差を示しました。',
      ],
      [
        '磁石で着脱する',
        '枠の裏には、ねじで固定した8個の磁石があります。本体まで残り約1cmになると、最後は短い動きで吸い付くようにしました。最終シーンでは「分解」と「付ける」を切り替えて、枠の裏側からも確かめられます。',
      ],
    ],
  },
  plane: {
    title: 'RC Plane 2',
    label: 'Interactive model',
    english:
      'Scroll through one flight, from takeoff to landing, to see how the landing gear, control surfaces and lights work. At the end, use the buttons to move each part yourself, or drag to turn the aircraft.',
    image: '/images/rc-plane-2.webp',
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
        'Blenderで左右のエルロンや脚を別々に動かせるようにし、動きと機体の形をひとつのGLBファイルにまとめました。ブラウザでは、スクロールした量に合わせてThree.jsで脚と舵を動かします。',
      ],
      [
        '1回の飛行として見せる',
        '離陸、旋回、夜の飛行、着陸の順に場面を並べ、脚も舵も灯火も、飛行の中で使う場面で見せています。先に舵だけを動かし、少し遅れて機体を傾けるので、どの舵が何をするのかを目で追えます。',
      ],
      [
        '全体と細部を行き来する',
        '最後の「動かして見る」では、脚、3方向の舵、灯火をボタンで動かせます。「自由に回す」を押すと、ドラッグで好きな角度から眺められます。左右の翼が逆向きに動く様子を見比べてみてください。',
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
          href={project === 'plane' ? '/works/symphony' : '/works/rc-plane-2'}
        >
          {project === 'sky' ? '前の作品' : '次の作品'}　
          {project === 'plane' ? 'Symphony' : 'RC Plane 2'} ↗
        </Link>
      </footer>
    </article>
  );
}
