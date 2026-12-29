'use client';
import type { ReactNode } from 'react';

import ProductTour from '../_tour/ProductTour';
import { arrows, chapters, holds, labels, stops } from './timeline';
import s from './viewer.module.css';
const load = () => import('./scene');

type Copy = {
  /** 出ている間のスクロール量 */
  from: number;
  to: number;
  title: ReactNode;
  body?: ReactNode;
  place?: 'low' | 'high';
};
const copies: Copy[] = [
  {
    from: 1,
    to: 1.45,
    title: '翼と胴体が、ひとつながり',
    body: '翼と胴体を一体にしたコンセプトRC機です。',
  },
  { from: 1.9, to: 2.3, title: '上から見ると、大きな翼', place: 'high' },
  { from: 2.68, to: 3.05, title: '横から見ると、この薄さ', place: 'low' },
  { from: 3.38, to: 3.75, title: '離陸したら、脚をしまう' },
  {
    from: 4,
    to: 4.42,
    title: '車輪をたたむ',
    body: '前脚と主脚が、薄い胴体に収まります。',
  },
  { from: 4.66, to: 4.95, title: 'ふたが閉じて、平らになる' },
  { from: 5.28, to: 5.7, title: '飛行機は、どうやって傾く？', place: 'low' },
  { from: 5.95, to: 6.34, title: '左右の舵が、逆に動く', place: 'low' },
  {
    from: 6.6,
    to: 7,
    title: '機体が、左へ傾く',
    body: '舵を戻すと、水平に戻ります。',
    place: 'high',
  },
  { from: 7.4, to: 7.74, title: '水平尾翼を上げると', place: 'low' },
  { from: 8, to: 8.36, title: '機首が上がる', place: 'low' },
  {
    from: 8.66,
    to: 9.05,
    title: '垂直尾翼は、機首を左右へ',
    body: '2枚を同じ側へ振ります。',
    place: 'high',
  },
  { from: 9.38, to: 9.72, title: '向かってくる', place: 'low' },
  {
    from: 10.05,
    to: 10.4,
    title: '離れていく',
    body: '赤と緑の並びで、機体の向きが分かります。',
    place: 'low',
  },
  {
    from: 10.62,
    to: 10.96,
    title: '白い光で、居場所を知らせる',
    place: 'high',
  },
  { from: 11.26, to: 11.62, title: '脚を出して、灯りをつける' },
  { from: 11.98, to: 12.36, title: 'おかえり' },
];
const buttons = [
  '脚をしまう',
  '左右に傾ける',
  '機首を上下に',
  '機首を左右に',
  '灯火',
  '自由に回す',
];

export default function Viewer() {
  return (
    <ProductTour
      theme={s}
      load={load}
      chapters={chapters}
      holds={holds}
      stops={stops}
      buttons={buttons}
      name="RC Plane 2"
      poster="/images/rc-plane-2.webp"
      titles={[
        '機体',
        'シルエット',
        '脚の格納',
        '旋回',
        '尾翼',
        '夜間飛行',
        '着陸',
        '操作',
      ]}
      hint="「左右に傾ける」で、翼の後ろの舵に注目。"
      notes="/works/rc-plane-2"
      next={{ title: 'Symphony', href: '/works/symphony' }}
      before={
        <div className={s.title} data-from="-1" data-to="0.55">
          <h1 data-title="">RC Plane 2</h1>
        </div>
      }
    >
      <svg className={s.arrows} aria-hidden="true">
        <defs>
          <marker
            id="rc-plane-tip"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M0 0 10 5 0 10z" />
          </marker>
        </defs>
        {arrows.map(({ both }, i) => (
          <polyline
            key={i}
            data-arrow={i}
            markerEnd="url(#rc-plane-tip)"
            markerStart={both ? 'url(#rc-plane-tip)' : undefined}
          />
        ))}
      </svg>
      {copies.map(({ from, to, title, body, place }) => (
        <section
          key={from}
          className={s.copy}
          data-place={place}
          data-from={from}
          data-to={to}
        >
          <h2>{title}</h2>
          {body && <p>{body}</p>}
        </section>
      ))}
      {labels.map(({ text, tone }, i) => (
        <span key={i} className={s.label} data-label={i} data-tone={tone}>
          {text}
        </span>
      ))}
      <small className={s.note} data-from="3.4" data-to="12.36">
        飛行の動きはCGによる演出です
      </small>
    </ProductTour>
  );
}
