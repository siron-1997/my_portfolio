'use client';
import type { ReactNode } from 'react';

import ProductTour from '../_tour/ProductTour';
import { Comparison, note } from './Comparison';
import { chapters, COMPARE_AT, holds, stops } from './timeline';
import s from './viewer.module.css';
const load = () => import('./scene');

type Copy = {
  /** 出ている間のスクロール量 */
  from: number;
  to: number;
  title: ReactNode;
  body?: ReactNode;
  place?: 'high' | 'low';
};
const copies: Copy[] = [
  {
    from: 0.6,
    to: 0.95,
    title: <>反射を抑える、偏光フィルター</>,
    body: 'リングフラッシュに磁石で着脱できます。',
  },
  { from: 1.62, to: 2, title: '光を当てると、テカる', place: 'low' },
  {
    from: 2.45,
    to: 3.05,
    title: '輪の中だけ、テカリが消える',
    body: (
      <>
        輪の内側はフィルターあり
        <br />
        外側はフィルターなし
      </>
    ),
  },
  {
    from: 3.55,
    to: 3.92,
    title: '光は、いろいろな向きに揺れている',
    place: 'low',
  },
  {
    from: 4.1,
    to: 4.48,
    title: 'フィルムを通ると、縦だけになる',
    place: 'low',
  },
  { from: 4.74, to: 5.02, title: 'テカリは、縦のまま返ってくる', place: 'low' },
  {
    from: 5.18,
    to: 5.52,
    title: 'レンズ側の偏光板を回し、反射を抑える',
    place: 'low',
  },
  { from: 5.98, to: 6.48, title: '5つの層のフィルター' },
  {
    from: 6.88,
    to: 7.34,
    title: '厚さ0.2mmの偏光フィルム',
    body: '1mmのアクリル板2枚で挟みます。',
  },
  { from: 7.62, to: 8.02, title: '重ねて、閉じる' },
  {
    from: 8.4,
    to: 8.94,
    title: '磁石を、ねじで固定',
    body: '枠の裏に8個の磁石を並べ、1個ずつねじで留めます。',
  },
  { from: 9.92, to: 10.2, title: '本体に近づけると', place: 'high' },
  {
    from: 10.3,
    to: 10.62,
    title: '磁石で、ぴたりと装着',
    body: '付け外しに工具は要りません。',
  },
];
const labels: [id: string, text: string, className?: string][] = [
  ['upright', '縦の揺れだけ'],
  ['plate', 'レンズ側の偏光板', s.tall],
  ['glare', 'テカリ（縦のまま戻る）', s.gold],
  ['color', '物の色（向きが散る）', s.green],
  ['top', '枠'],
  ['upper', 'アクリル'],
  ['film', '偏光フィルム', s.tall],
  ['lower', 'アクリル'],
  ['bottom', '枠'],
  ['thickUpper', '1mm'],
  ['thickFilm', '0.2mm'],
  ['thickLower', '1mm'],
];
const buttons = ['分解', '付ける', '発光', '自由に回す'];

export default function Viewer() {
  return (
    <ProductTour
      theme={s}
      load={load}
      chapters={chapters}
      holds={holds}
      stops={stops}
      buttons={buttons}
      name="AR400 Polarizer Mount"
      poster="/images/ar400.webp"
      titles={[
        'フィルター',
        '反射の差',
        '偏光の仕組み',
        '5層の構造',
        '磁石の固定',
        '装着',
        '撮影比較',
        '操作',
      ]}
      compareAt={COMPARE_AT}
      hint="分解して層を確認し、本体に付けて発光できます。"
      notes="/works/ar400"
      next={{ title: 'RC Plane 2', href: '/works/3d/rc_plane' }}
    >
      <Comparison />
      <div className={s.title} data-from="-1" data-to="0.51">
        <h1>
          <small>AR400</small>
          Polarizer Mount
        </h1>
      </div>
      <div className={s.title} data-from="11.32" data-to="11.62">
        <h2>
          光が、
          <br />
          変わる
        </h2>
      </div>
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
      {labels.map(([id, text, className]) => (
        <span
          key={id}
          className={`${s.label} ${className ?? ''}`}
          data-label={id}
        >
          {text}
          <svg aria-hidden="true" className={s.leader} width="8">
            <line x1="4" x2="4" y2="100%" stroke="currentColor" />
            <circle cx="4" cy="100%" r="2" fill="currentColor" />
          </svg>
        </span>
      ))}
      <figure className={s.eye} data-from="4.74" data-to="5.55" data-eye="">
        <figcaption>レンズに写る像</figcaption>
        <div />
      </figure>
      <small className={s.note} data-from="1.6" data-to="3.05">
        {note}
      </small>
      <small className={s.note} data-from="4.74" data-to="5.55">
        {note}
      </small>
    </ProductTour>
  );
}
