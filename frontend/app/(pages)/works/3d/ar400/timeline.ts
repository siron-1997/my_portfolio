/**
 * 絵コンテの時間割り。t はスクロール量（画面の高さを1とする）。
 * 座標はフィルターの中心を原点とし、z が正面。単位は mm と度。
 */
export const LENGTH = 13;
/** この位置を越えると、フィルターが 0.1 秒で吸い付く */
export const SNAP_AT = 10.25;
/** 各場面の始まりと、止めて見せる位置 */
export const chapters = [0, 1.5, 3.5, 5.75, 8.2, 9.65, 11, 12.7];
export const COMPARE_AT = 12.01;
export const holds = [
  0.1,
  0.75,
  1.1,
  1.75,
  2.8,
  3.8,
  4.3,
  4.85,
  5.45,
  6.2,
  7.1,
  7.72,
  8.75,
  9.55,
  10.1,
  10.45,
  10.9,
  11.4,
  COMPARE_AT,
  LENGTH,
];

// 回転中の無字幕のカットはスクロールで見せる。
export const stops = [
  0,
  ...holds.filter((t) => ![0.1, 1.1, 9.55, 10.9].includes(t)),
];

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
  yaw: 0,
  tilt: 0,
  distance: 1150,
  /** 画面の縦に収める長さ */
  height: 212,
  /** 縦長の画面で、横に収める長さ */
  width: 205,
  x: 0,
  y: 2,
  z: 5,
  /** 画面の高さに対する、被写体のずらし量（右と上が正） */
  right: 0,
  up: 0,
  /** 背景の明るさ */
  back: 0,
  rim: 0.5,
  fill: 0.15,
  /** 面に映る柔らかい光。side と high は映る位置 */
  sheen: 0,
  side: 0,
  high: 60,
  sheenWidth: 420,
  sheenHeight: 620,
  /** アクリル板の見え方 */
  glass: 0.03,
};
export type Shot = typeof base;
const make = (from: Shot, changes: Partial<Shot>): Shot => ({
  ...from,
  ...changes,
});

const front = make(base, {
  sheen: 6,
  rim: 0.9,
  side: -120,
  high: 0,
  sheenWidth: 200,
  sheenHeight: 1300,
});
const turned = make(base, {
  yaw: -32,
  tilt: 5,
  height: 215,
  right: 0.17,
  back: 0.25,
  rim: 1,
  sheen: 4.6,
  side: 60,
  high: 140,
});
const edge = make(turned, {
  yaw: -78,
  tilt: 7,
  height: 222,
  sheen: 2.4,
  side: 0,
  high: 110,
  sheenWidth: 200,
  sheenHeight: 700,
});
const lens = make(base, {
  yaw: -180,
  distance: 700,
  height: 190,
  width: 200,
  y: 0,
  z: 0,
  right: 0.11,
  rim: 1.1,
  fill: 0.5,
});
const light = make(base, {
  yaw: -303,
  tilt: 19,
  height: 286,
  width: 400,
  y: 0,
  z: 4,
  up: 0.075,
  back: 0.2,
  rim: 1.1,
  fill: 0.35,
  sheen: 0.8,
  high: 170,
  sheenWidth: 500,
  sheenHeight: 700,
});
const returning = make(light, {
  height: 222,
  width: 300,
  up: 0.06,
  right: 0.05,
});
const layers = make(base, {
  yaw: -420,
  tilt: 9,
  height: 288,
  width: 260,
  y: 4,
  z: 56,
  right: 0.17,
  back: 0.75,
  rim: 0.9,
  fill: 0.4,
  sheen: 2.6,
  high: 60,
  sheenWidth: 320,
  sheenHeight: 800,
  glass: 0.13,
});
const section = make(layers, {
  yaw: -444,
  tilt: 16,
  distance: 420,
  height: 30,
  width: 40,
  y: 86.5,
  z: 13,
  right: 0.31,
  rim: 1.2,
  fill: 0.85,
  sheen: 1.6,
  glass: 0.26,
});
const stacked = make(layers, {
  yaw: -457,
  tilt: 8,
  distance: 1000,
  height: 215,
  width: 215,
  y: 0,
  z: 25,
  fill: 0.9,
  sheen: 1.2,
  glass: 0.2,
});
const magnet = make(base, {
  yaw: -531,
  tilt: 15,
  distance: 200,
  height: 46,
  width: 48,
  x: 59.6,
  y: 60.4,
  z: -3,
  right: 0.17,
  back: 0.5,
  rim: 1.2,
  fill: 1.1,
});
const magnets = make(magnet, {
  yaw: -516,
  tilt: 10,
  distance: 430,
  height: 215,
  width: 220,
  x: 0,
  y: 0,
  z: 0,
});
const gapView = make(base, {
  yaw: -480,
  tilt: 15,
  distance: 420,
  height: 74,
  width: 78,
  x: 14,
  y: 78,
  z: 12,
  right: 0.17,
  back: 0.5,
  rim: 1.6,
  fill: 1,
});
const attached = make(turned, {
  yaw: -404,
  tilt: 7,
  height: 262,
  width: 335,
  x: 8,
  y: -14,
  z: 0,
  back: 0.45,
  sheen: 5,
  side: 40,
  high: 130,
});
const flash = make(base, { yaw: -360, back: 0, rim: 0.7 });
const room = make(attached, {
  height: 282,
  width: 390,
  x: 0,
  y: -16,
  z: 60,
  back: 3.4,
  rim: 0.9,
  fill: 1.3,
  sheen: 4,
  side: 60,
  high: 120,
  sheenWidth: 460,
  sheenHeight: 640,
});

const shots: [at: number, shot: Shot][] = [
  [0, front],
  [0.35, make(front, { side: 40 })],
  [0.65, turned],
  [0.85, make(turned, { side: 0 })],
  [1.05, edge],
  [1.15, edge],
  [1.55, lens],
  [3.1, lens],
  [
    3.5,
    make(light, {
      tilt: 17,
      height: 200,
      width: 250,
      x: -14,
      y: 8,
      z: -58,
      up: 0.15,
    }),
  ],
  [
    3.95,
    make(light, {
      tilt: 17,
      height: 200,
      width: 250,
      x: -14,
      y: 8,
      z: -50,
      up: 0.15,
    }),
  ],
  [4.15, light],
  [4.5, light],
  [4.7, returning],
  [5.55, returning],
  [5.98, layers],
  [6.5, make(layers, { yaw: -422 })],
  [6.88, section],
  [7.35, make(section, { yaw: -445 })],
  [7.65, stacked],
  [8.05, make(stacked, { yaw: -462, height: 205 })],
  [8.4, magnet],
  [8.9, make(magnet, { yaw: -529 })],
  [9.15, magnets],
  [9.6, make(magnets, { yaw: -513 })],
  [9.95, gapView],
  [10.6, gapView],
  [10.88, attached],
  [10.98, attached],
  [11.2, flash],
  [12.42, flash],
  [12.44, room],
  [LENGTH, room],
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
