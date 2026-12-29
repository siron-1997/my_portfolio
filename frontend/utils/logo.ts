type Point = [x: number, y: number];
type Kind = 'line' | 'ring';
type Piece = { kind: Kind; color: string; length: number; points: Point[] };
export type LogoStroke = { d: string; color: string; width: number };

/** ロゴの表示領域。文字の高さは約22、うさぎの高さは約48。 */
export const LOGO_WIDTH = 150;
export const LOGO_HEIGHT = 56;

const STEPS = 14;
const STROKE = 7;
const NAME_SCALE = 0.55;
const RABBIT_SCALE = 0.325;
/** 組み替えの途中で、奥行きを見せるための視点の距離。 */
const DISTANCE = 210;
const DEPTHS = [35, -30, 15, -42, 28, -12, 42, -22];

/** 座って片耳を折ったうさぎの輪郭。尾の位置だけを空け、名前のOを置く。 */
const RABBIT =
  'M27 104C32 78 60 72 86 62C76 48 62 28 62 14C62 4 73 3 79 12C88 26 94 38 99 49C98 34 101 19 112 14C124 9 137 19 141 32C143 41 135 44 129 37C123 30 116 30 114 38C113 43 112 48 112 53C126 55 138 63 143 74C146 82 141 88 133 89C128 90 123 91 119 93C115 108 119 126 124 137C126 146 131 150 141 150L47 150';
const TAIL: Point = [21, 130];
const RABBIT_CENTER: Point = [70, 79];

function lengths(points: Point[]) {
  const total = [0];
  for (let i = 1; i < points.length; i++)
    total.push(
      total[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1],
        ),
    );
  return total;
}

/** 折れ線の from から to までを、同じ間隔の点に置き直す。 */
function resample(points: Point[], from: number, to: number): Point[] {
  const total = lengths(points);
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const at = from + ((to - from) * i) / STEPS;
    let next = 1;
    while (next < points.length - 1 && total[next] < at) next++;
    const [a, b] = [points[next - 1], points[next]];
    const rate = (at - total[next - 1]) / (total[next] - total[next - 1]);
    return [a[0] + (b[0] - a[0]) * rate, a[1] + (b[1] - a[1]) * rate];
  });
}

function arc(x: number, y: number, r: number, from: number, to: number) {
  return Array.from({ length: 33 }, (_, i): Point => {
    const angle = ((from + ((to - from) * i) / 32) * Math.PI) / 180;
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
  });
}

/** M・C・L だけで書いた輪郭を折れ線にする。 */
function outline(path: string): Point[] {
  const points: Point[] = [];
  for (const [, command, text] of path.matchAll(/([MCL])([^MCL]+)/g)) {
    const n = text.trim().split(/\s+/).map(Number);
    if (command !== 'C') {
      points.push([n[0], n[1]]);
      continue;
    }
    const [x, y] = points[points.length - 1];
    for (let i = 1; i <= 24; i++) {
      const t = i / 24;
      const u = 1 - t;
      const curve = (a: number, b: number, c: number, d: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      points.push([curve(x, n[0], n[2], n[4]), curve(y, n[1], n[3], n[5])]);
    }
  }
  return points;
}

/** JUNPEI OUE を、うさぎと共通の24個の部品で組む。 */
function nameParts() {
  const top = -3.5;
  const bottom = 37.5;
  const pieces: Piece[] = [];
  const add = (points: Point[], color = '#fff', kind: Kind = 'line') => {
    const length = lengths(points)[points.length - 1];
    pieces.push({
      kind,
      color,
      length,
      points: resample(points, 0, length),
    });
  };
  const line = (x: number, y: number, x2: number, y2: number) =>
    add([
      [x, y],
      [x2, y2],
    ]);
  const letterU = (x: number) => {
    line(x, top, x, 25);
    add(arc(x + 9, 25, 9, 180, 0));
    line(x + 18, 25, x + 18, top);
  };
  const letterE = (x: number) => {
    line(x, top, x, bottom);
    line(x, 0, x + 16, 0);
    line(x, 17, x + 13, 17);
    line(x, 34, x + 16, 34);
  };
  line(17, top, 17, 25);
  add(arc(8, 25, 9, 0, 180));
  letterU(29);
  line(59, bottom, 59, 9);
  add(arc(68, 9, 9, 180, 360));
  line(77, 9, 77, bottom);
  line(89, top, 89, bottom);
  add([[89, 0], ...arc(98, 9.5, 9.5, -90, 90), [89, 19]]);
  letterE(119);
  line(148, top, 148, bottom);
  add(arc(192, 17, 17, -90, 180), '#7ef5e3', 'ring');
  add(arc(192, 17, 17, 180, 270), '#33296b', 'ring');
  letterU(222);
  letterE(252);
  return pieces;
}

const mean = (points: Point[]): Point => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, y]) => sum + y, 0) / points.length,
];
const direction = (points: Point[]) => {
  const last = points[points.length - 1];
  return Math.atan2(last[1] - points[0][1], last[0] - points[0][0]);
};
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const LOGO_PIECES = nameParts();
const contour = outline(RABBIT);
const contourLength = lengths(contour)[contour.length - 1];
const lineLength = LOGO_PIECES.reduce(
  (sum, { kind, length }) => sum + (kind === 'line' ? length : 0),
  0,
);
/** 名前の線を全部つなぐと、輪郭をちょうど一周する倍率。 */
const ratio = contourLength / lineLength;

let used = 0;
const parts = LOGO_PIECES.map((piece, index) => {
  let rabbit: Point[];
  if (piece.kind === 'ring') {
    rabbit = piece.points.map(([x, y]) => [
      TAIL[0] + (x - 192) * ratio,
      TAIL[1] + (y - 17) * ratio,
    ]);
  } else {
    const from = used;
    used += piece.length * ratio;
    rabbit = resample(contour, from, Math.min(used, contourLength));
  }
  const name = piece.points.map(([x, y]): Point => [
    (x + 4.5) * NAME_SCALE,
    LOGO_HEIGHT / 2 + (y - 17) * NAME_SCALE,
  ]);
  rabbit = rabbit.map(([x, y]) => [
    26 + (x - RABBIT_CENTER[0]) * RABBIT_SCALE,
    LOGO_HEIGHT / 2 + (y - RABBIT_CENTER[1]) * RABBIT_SCALE,
  ]);
  let turn = wrap(direction(rabbit) - direction(name));
  // 線には向きがないため、回転が小さい側へ組み替える。
  if (piece.kind === 'line' && Math.abs(turn) > Math.PI / 2) {
    rabbit.reverse();
    turn = wrap(direction(rabbit) - direction(name));
  }
  if (piece.kind === 'ring') turn = 0;
  const [nameCenter, rabbitCenter] = [mean(name), mean(rabbit)];
  const cos = Math.cos(-turn);
  const sin = Math.sin(-turn);
  // リングの2色は離さず、一つの輪として動かす。
  const order = index === 16 ? 15 : index;
  return {
    ...piece,
    turn,
    nameCenter,
    rabbitCenter,
    delay: order / (LOGO_PIECES.length - 1),
    depth: DEPTHS[order % DEPTHS.length],
    name: name.map(([x, y]): Point => [x - nameCenter[0], y - nameCenter[1]]),
    rabbit: rabbit.map(([px, py]): Point => {
      const x = px - rabbitCenter[0];
      const y = py - rabbitCenter[1];
      return [x * cos - y * sin, x * sin + y * cos];
    }),
  };
});

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** 0でうさぎ、1で名前。奥の部品から順に返す。 */
export function logoFrame(progress: number): LogoStroke[] {
  const swing = Math.sin(Math.PI * progress);
  const cos = Math.cos(swing * 0.8);
  const sin = Math.sin(swing * 0.8);
  return parts
    .map((part) => {
      const t = ease(
        Math.min(1, Math.max(0, progress * 1.35 - part.delay * 0.35)),
      );
      const angle = part.turn * (1 - t);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const z = part.depth * Math.sin(Math.PI * t);
      const cx = mix(part.rabbitCenter[0], part.nameCenter[0], t);
      const cy = mix(part.rabbitCenter[1], part.nameCenter[1], t);
      let far = 0;
      const points = part.name.map(([nx, ny], i) => {
        const x = mix(part.rabbit[i][0], nx, t);
        const y = mix(part.rabbit[i][1], ny, t);
        const px = cx + x * c - y * s - LOGO_WIDTH / 2;
        const py = cy + x * s + y * c - LOGO_HEIGHT / 2;
        const depth = z * cos - px * sin;
        const scale = DISTANCE / (DISTANCE + depth);
        far += depth / part.name.length;
        return (
          (LOGO_WIDTH / 2 + (px * cos + z * sin) * scale).toFixed(2) +
          ' ' +
          (LOGO_HEIGHT / 2 + py * scale).toFixed(2)
        );
      });
      const width = STROKE * mix(ratio * RABBIT_SCALE * 1.15, NAME_SCALE, t);
      return {
        d: 'M' + points.join('L'),
        color: part.color,
        width: +((width * DISTANCE) / (DISTANCE + far)).toFixed(2),
        far: far - (part.kind === 'ring' ? 0.25 : 0),
      };
    })
    .sort((a, b) => b.far - a.far)
    .map(({ d, color, width }) => ({ d, color, width }));
}
