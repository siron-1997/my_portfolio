/**
 * 絵コンテの時間割り。t はスクロール量（画面の高さを1とする）。
 * 座標は床を y = 0 とし、機首が +z、左の翼が +x。単位は m と度。
 */
export const LENGTH = 13;
/** 各場面の始まりと、止めて見せる位置 */
export const chapters = [0, 1.55, 3.05, 5.05, 7.1, 9.15, 10.98, 12.7];
export const holds = [
  0, 1.25, 2.08, 2.85, 3.55, 4.25, 4.8, 5.45, 6.15, 6.8, 7.55, 8.2, 8.85, 9.5,
  10.2, 10.75, 11.42, 12.15, 13,
];

// 問いかけと動作、結果をボタンでも順に追う。
export const stops = holds;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** t が a から b へ進む間に 0 から 1 へ滑らかに変わる */
export const span = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** a〜b で現れ、c〜d で消える */
export const pulse = (t: number, a: number, b: number, c: number, d: number) =>
  span(t, a, b) * (1 - span(t, c, d));

const base = {
  /** カメラの方位（0 が正面、90 が左の翼側）と仰角 */
  az: 0,
  el: 3,
  /** 画面の横に収める長さ。narrow は縦長の画面用 */
  wide: 1.75,
  narrow: 1.45,
  x: 0,
  y: 0.17,
  z: -0.05,
  /** 画面の幅に対する、被写体の右へのずらし量 */
  right: 0,
  /** 背景の明るさ */
  back: 0.5,
  /** 機体に映る面光源の強さ。ridge は上の光の仰角 */
  rim: 1,
  top: 0.9,
  ridge: 62,
  under: 0,
  key: 0,
  /** まわりの明るさと、床の見え方 */
  room: 0,
  floor: 0,
  /** 灯火 */
  nav: 1,
  strobe: 0,
  beacon: 0,
  landing: 0,
};
export type Shot = typeof base;
const make = (from: Shot, changes: Partial<Shot>): Shot => ({
  ...from,
  ...changes,
});

const front = make(base, { rim: 1.6, top: 0.7, ridge: 50 });
const quarter = make(base, {
  az: 38,
  el: 20,
  wide: 2,
  narrow: 1.5,
  right: 0.13,
});
const above = make(base, {
  az: 180,
  el: 90,
  wide: 3.25,
  narrow: 1.75,
  z: 0.04,
  right: 0.15,
  rim: 1,
  top: 0.9,
  ridge: 72,
  nav: 0,
});
const side = make(base, {
  az: 90,
  el: 1,
  narrow: 1.55,
  y: 0.19,
  z: 0.112,
  rim: 0.8,
  top: 0.8,
  ridge: 75,
  nav: 0,
});
const belly = make(base, {
  az: 35,
  el: -24,
  wide: 1.85,
  narrow: 1.5,
  y: 0.13,
  z: 0,
  right: 0.11,
  rim: 0.8,
  top: 0.3,
  under: 1,
  nav: 0.4,
});
const wheels = make(belly, {
  az: 0,
  el: -22,
  wide: 1.25,
  narrow: 1.2,
  y: 0.14,
  right: 0.16,
});
const behind = make(base, {
  az: 180,
  el: 14,
  wide: 1.8,
  narrow: 1.5,
  rim: 0.9,
  top: 0.8,
});
const ailerons = make(behind, { el: 20, wide: 1.65, z: -0.24, top: 1 });
const tail = make(base, {
  az: 128,
  el: 14,
  wide: 1.25,
  narrow: 1.35,
  y: 0.2,
  z: -0.42,
  right: 0.16,
  rim: 0.8,
  nav: 0.5,
});
const climb = make(base, {
  az: 80,
  el: 4,
  wide: 1.9,
  narrow: 1.55,
  right: 0.13,
  rim: 0.8,
  ridge: 70,
  nav: 0.5,
});
const rudders = make(base, {
  az: 180,
  el: 48,
  wide: 1.5,
  narrow: 1.3,
  y: 0.2,
  z: -0.3,
  right: 0.16,
  rim: 0.8,
  ridge: 35,
  nav: 0.5,
});
const coming = make(base, {
  az: 360,
  el: 6,
  back: 0,
  rim: 0.16,
  top: 0,
});
const leaving = make(coming, { az: 540, el: 8 });
const flashing = make(coming, {
  az: 575,
  el: 24,
  wide: 1.9,
  narrow: 1.5,
  right: 0.12,
  rim: 0.25,
  strobe: 1,
  beacon: 1,
});
const landing = make(base, {
  az: 706,
  el: 5,
  wide: 2,
  narrow: 1.6,
  y: 0.26,
  right: 0.12,
  back: 0,
  rim: 0.6,
  top: 0.35,
  floor: 1,
  landing: 1,
});
const landed = make(landing, {
  az: 688,
  el: 9,
  y: 0.17,
  rim: 0.8,
  top: 0.6,
});
export const last = make(base, {
  az: 758,
  el: 18,
  wide: 2.2,
  narrow: 1.7,
  right: 0.155,
  back: 2.2,
  top: 1.2,
  key: 0.8,
  room: 1,
  floor: 1,
});

const shots: [at: number, shot: Shot][] = [
  [0, front],
  [0.5, front],
  [1, quarter],
  [1.45, make(quarter, { az: 42 })],
  [1.88, above],
  [2.3, above],
  [2.65, side],
  [3.05, side],
  [3.4, belly],
  [3.75, make(belly, { az: 32 })],
  [4, wheels],
  [4.45, wheels],
  [4.68, belly],
  [4.95, make(belly, { az: 38 })],
  [5.3, behind],
  [5.65, behind],
  [5.9, ailerons],
  [6.35, ailerons],
  [6.65, behind],
  [7, behind],
  [7.38, tail],
  [7.72, tail],
  [8.02, climb],
  [8.36, climb],
  [8.66, rudders],
  [9.05, rudders],
  [9.4, coming],
  [9.72, coming],
  [9.88, make(coming, { az: 450, el: -52, wide: 2.1 })],
  [10.06, leaving],
  [10.4, leaving],
  [10.62, flashing],
  [10.96, flashing],
  [11.28, landing],
  [11.62, landing],
  [11.98, landed],
  [12.36, landed],
  [12.7, last],
  [LENGTH, last],
];

export function shotAt(t: number): Shot {
  const next = shots.findIndex(([at]) => at > t);
  if (next === 0) return shots[0][1];
  if (next < 0) return shots[shots.length - 1][1];
  const [from, a] = shots[next - 1];
  const [to, b] = shots[next];
  const k = span(t, from, to);
  const shot = { ...a };
  for (const key of Object.keys(a) as (keyof Shot)[])
    shot[key] = mix(a[key], b[key], k);
  return shot;
}

/** 機体の動き。fold は脚の収納、roll・pitch・yaw は舵、残りは機体の姿勢 */
export function flightAt(t: number) {
  return {
    fold: 1 - pulse(t, 3.05, 3.38, 3.98, 4.6) - span(t, 11, 11.32),
    roll: pulse(t, 5.88, 6.08, 6.72, 6.95),
    pitch: pulse(t, 7.36, 7.54, 8.3, 8.55),
    yaw: pulse(t, 8.62, 8.8, 9.05, 9.25),
    bank: 38 * pulse(t, 6.38, 6.72, 7, 7.28),
    nose:
      17 * pulse(t, 7.78, 8.08, 8.34, 8.62) +
      5 * pulse(t, 11, 11.28, 11.8, 11.98),
    head: 9 * pulse(t, 8.76, 9, 9.08, 9.3),
    lift: 0.2 * span(t, 11, 11.2) * (1 - span(t, 11.6, 11.92)),
  };
}

type P = [number, number, number];
/** 弧の上の点。後ろから見て、機体の軸のまわりを回る */
const arc = (from: number, to: number): P[] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = (mix(from, to, i / 12) * Math.PI) / 180;
    return [0.62 * Math.cos(a), 0.19 + 0.62 * Math.sin(a), -0.1];
  });
/** 矢印と寸法線。both は両端に矢じりを付ける */
export const arrows: { at: P[]; range: [number, number]; both?: boolean }[] = [
  {
    at: [
      [0.614, 0.17, -0.68],
      [-0.614, 0.17, -0.68],
    ],
    range: [1.95, 2.3],
    both: true,
  },
  {
    at: [
      [0.72, 0.17, 0.771],
      [0.72, 0.17, -0.546],
    ],
    range: [1.95, 2.3],
    both: true,
  },
  {
    at: [
      [0, 0.09, 0.05],
      [0, 0.285, 0.05],
    ],
    range: [2.7, 3.05],
    both: true,
  },
  {
    at: [
      [0, 0.02, 0.27],
      [0, 0.07, 0.06],
    ],
    range: [4.02, 4.4],
  },
  {
    at: [
      [0.135, 0, -0.24],
      [0.135, 0.02, -0.06],
    ],
    range: [4.02, 4.4],
  },
  {
    at: [
      [-0.135, 0, -0.24],
      [-0.135, 0.02, -0.06],
    ],
    range: [4.02, 4.4],
  },
  {
    at: [
      [0.43, 0.21, -0.43],
      [0.43, 0.34, -0.43],
    ],
    range: [6, 6.32],
  },
  {
    at: [
      [-0.43, 0.14, -0.43],
      [-0.43, 0.01, -0.43],
    ],
    range: [6, 6.32],
  },
  { at: arc(5, -22), range: [6.62, 6.98] },
  { at: arc(185, 158), range: [6.62, 6.98] },
  {
    at: [
      [0.29, 0.215, -0.6],
      [0.29, 0.33, -0.6],
    ],
    range: [7.45, 7.72],
  },
  {
    at: [
      [0, 0.42, 0.72],
      [0, 0.58, 0.67],
    ],
    range: [8.02, 8.34],
  },
  {
    at: [
      [-0.2, 0.37, -0.53],
      [-0.06, 0.37, -0.53],
    ],
    range: [8.72, 9.02],
  },
  {
    at: [
      [0.22, 0.37, -0.53],
      [0.36, 0.37, -0.53],
    ],
    range: [8.72, 9.02],
  },
];
/** 名前を付ける位置 */
export const labels: {
  text: string;
  at: P;
  range: [number, number];
  tone?: 'red' | 'green';
}[] = [
  { text: '翼幅 1228mm', at: [0, 0.17, -0.63], range: [1.98, 2.3] },
  { text: '全長 1317mm', at: [0.5, 0.17, 0.5], range: [1.98, 2.3] },
  { text: '約13cm', at: [0, 0.04, 0.05], range: [2.72, 3.05] },
  { text: '上へ', at: [0.43, 0.39, -0.43], range: [6, 6.32] },
  { text: '下へ', at: [-0.43, -0.04, -0.43], range: [6, 6.32] },
  {
    text: '左の翼',
    at: [0.609, 0.28, -0.36],
    range: [9.42, 9.72],
    tone: 'red',
  },
  {
    text: '右の翼',
    at: [-0.609, 0.28, -0.36],
    range: [9.42, 9.72],
    tone: 'green',
  },
  {
    text: '左の翼',
    at: [0.609, 0.28, -0.36],
    range: [10.08, 10.4],
    tone: 'red',
  },
  {
    text: '右の翼',
    at: [-0.609, 0.28, -0.36],
    range: [10.08, 10.4],
    tone: 'green',
  },
  { text: '尾灯', at: [0, 0.31, -0.514], range: [10.08, 10.4] },
];
