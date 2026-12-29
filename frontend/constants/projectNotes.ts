import { SYMPHONY_COVER } from '@/constants/works';
import type { PublishedNote } from '@/types/notes';

// 並び順がそのまま「次の作品」の順番。最後からは先頭に戻る。
export const projectNotes = [
  {
    id: 'plane',
    slug: 'rc-plane-2',
    title: 'RC Plane 2',
    lead: '飛行機はどうやって傾くのか。機体を一周したら、翼の後ろで動く小さな板に注目してください。',
    cover: {
      kind: 'scene',
      placement: 'above-title',
      image: {
        src: '/images/notes/rc-plane-2-cover.webp',
        alt: '着陸したRC Plane 2の機体',
        width: 2560,
        height: 1600,
      },
    },
    action: {
      label: '3Dモデルを操作する',
      href: '/works/3d/rc_plane',
    },
    facts: [
      {
        label: '担当範囲',
        value: '機体の造形・可動部のアニメーション・3Dビューアの実装',
      },
      {
        label: '制作環境',
        value: 'Blender / Three.js / GSAP',
      },
    ],
    english:
      'Scroll through one flight, from takeoff to landing, to see how the landing gear, control surfaces and lights work. At the end, use the buttons to move each part yourself, or drag to turn the aircraft.',
    chapters: [
      {
        title: '機体をつくる',
        body: 'コンセプトRC飛行機の輪郭は、見る方向によって大きく変わります。まずは翼を真横から眺めてみてください。次に視点を下へ回すと、胴体の中に車輪を収めるための空間が見えてきます。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/rc-plane-2-1.webp',
            alt: '真横から見た薄い機体',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '動きを部品ごとに分ける',
        body: 'Blenderで左右のエルロンや脚を別々に動かせるようにし、動きと機体の形をひとつのGLBファイルにまとめました。ブラウザでは、スクロールした量に合わせてThree.jsで脚と舵を動かします。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/rc-plane-2-2.webp',
            alt: '左右の舵が逆向きに動く機体',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '1回の飛行として見せる',
        body: '離陸、旋回、夜の飛行、着陸の順に場面を並べ、脚も舵も灯火も、飛行の中で使う場面で見せています。先に舵だけを動かし、少し遅れて機体を傾けるので、どの舵が何をするのかを目で追えます。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/rc-plane-2-3.webp',
            alt: '左へ傾いて旋回する機体',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '全体と細部を行き来する',
        body: '最後の「動かして見る」では、脚、3方向の舵、灯火をボタンで動かせます。「自由に回す」を押すと、ドラッグで好きな角度から眺められます。左右の翼が逆向きに動く様子を見比べてみてください。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/rc-plane-2-4.webp',
            alt: '自由に動かせる最後の場面の機体',
            width: 1600,
            height: 1000,
          },
        },
      },
    ],
  },
  {
    id: 'polarizer',
    slug: 'ar400',
    title: 'AR400 Polarizer Mount',
    compact: true,
    lead: '壺の模様に重なる、白い輪の映り込み。偏光フィルターで写り方がどう変わるかを、同じ構図で見比べられます。',
    cover: {
      kind: 'scene',
      image: {
        src: '/images/notes/ar400-cover.webp',
        alt: 'フィルターを付ける前のリングフラッシュ',
        width: 2560,
        height: 1600,
      },
    },
    action: {
      label: '3Dモデルを操作する',
      href: '/works/3d/ar400',
    },
    facts: [
      {
        label: '担当範囲',
        value:
          '偏光フィルターの3D表現・分解と装着のアニメーション・比較ビューアの実装',
      },
      {
        label: '制作環境',
        value: 'Blender / Three.js / Next.js',
      },
    ],
    english:
      'Explore the five layers of a magnetic polarizer mount for the AR400 ring flash. Drag the divider to compare a simulated reflection with and without polarization. You can also disassemble the mount, attach it to the flash and inspect it from any angle.',
    chapters: [
      {
        title: '模様と映り込みを見比べる',
        body: '壺の赤と緑の帯を横切るように、左右の比較線を動かしてみてください。同じ模様の上で反射が変わる様子を追えます。比較画像は実写素材をもとに、フィルターの効果をCGで再現したものです。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/ar400-1.webp',
            alt: '左右でフィルターの有無を比べた壺',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '光の向きを見せる',
        body: 'リングフラッシュの前に置いたフィルムと、カメラのレンズ側で回す偏光板を分けて描きました。色の違う波は、光の揺れる向きを説明するための模式図です。レンズ側の板を回すと、左上の小さな像も変わります。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/ar400-2.webp',
            alt: '偏光板を通る光の波の模式図',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '薄いフィルムを支える',
        body: '厚さ0.2mmの偏光フィルムを、1mmのアクリル板2枚で挟み、さらに前後の枠で支えます。5層を一枚ずつ離し、縁に寄ることで、完成すると見えにくい厚みの差を示しました。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/ar400-3.webp',
            alt: '5層に分けたフィルターの構造',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '磁石で着脱する',
        body: '枠の裏には、ねじで固定した8個の磁石があります。本体まで残り約1cmになると、最後は短い動きで吸い付くようにしました。最終シーンでは「分解」と「付ける」を切り替えて、枠の裏側からも確かめられます。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/ar400-4.webp',
            alt: '磁石で本体に付く枠の縁',
            width: 1600,
            height: 1000,
          },
        },
      },
    ],
  },
  {
    id: 'sky',
    slug: 'symphony',
    title: 'Symphony',
    lead: '同じ扉に向かう道も、訪れる場所と時間によって空の色が変わります。',
    cover: {
      kind: 'scene',
      placement: 'beside-title',
      image: SYMPHONY_COVER,
    },
    action: {
      label: 'トップで体験する',
      href: '/',
    },
    facts: [
      {
        label: '担当範囲',
        value: '空間設計・気象データの連携・スクロール演出',
      },
      {
        label: '制作環境',
        value: 'Next.js / React Three Fiber / OpenWeather / GSAP',
      },
    ],
    english:
      'Scroll toward the door and step inside. The sky responds to local weather and time when location access is enabled. You can explore the scene without sharing your location.',
    chapters: [
      {
        title: '扉に近づく',
        body: 'トップページをゆっくりスクロールすると、カメラが風景の中を進みます。扉が開いた瞬間から、部屋に入るまでの視点の高さと、外の景色が見える範囲に注目してください。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/symphony-1.webp',
            alt: '春の昼、新緑の木々の間から見える木の扉と川',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '空を描く',
        body: '現在地の利用を許可すると、緯度と経度をもとにOpenWeatherから天気を取得します。現地の時間帯から空の色と光を決め、天気や雲量に応じて雲、霧、雨などの表現を組み合わせています。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/symphony-2.webp',
            alt: '秋の森の奥で山の稜線に沈む夕日',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '屋外と屋内をつなぐ',
        body: 'GSAPでスクロール量にカメラの位置と扉の開きを対応させました。雨の日は、扉を通り抜けるところで手前の雨を消し、屋内に入ったことが分かるようにしています。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/symphony-3.webp',
            alt: '手前の雨粒越しに見える、開いた扉と紫色の室内',
            width: 1600,
            height: 1000,
          },
        },
      },
      {
        title: '天気を待たずに始める',
        body: '最初は既定の夜空を表示します。位置情報を許可しなくても扉を通り抜け、作品一覧まで進めます。天気を取得できない場合にも、同じ操作で楽しめます。',
        visual: {
          kind: 'scene',
          image: {
            src: '/images/notes/symphony-4.webp',
            alt: '夏の星空と月の下で、足元まで明るく照らされた扉',
            width: 1600,
            height: 1000,
          },
        },
      },
    ],
  },
] as const satisfies readonly PublishedNote[];
