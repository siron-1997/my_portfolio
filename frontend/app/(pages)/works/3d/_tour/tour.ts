export type TourInput = {
  buttons: boolean[];
  seek: number;
  track: HTMLDivElement | null;
  played: string;
};
export type Start = (
  root: HTMLDivElement,
  canvas: HTMLCanvasElement,
  input: TourInput,
  onChapter: (chapter: number) => void,
  onStatus: (message: string) => void,
  onProgress: (event: ProgressEvent) => void,
) => () => void;
export const nearest = (holds: number[], goal: number) =>
  holds.reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));

// 小数ピクセルの丸めと、動きを減らす場合に画面に出ている静止位置に合わせる。
export function nextStop(stops: number[], position: number, direction: 1 | -1) {
  if (direction === 1)
    return stops.find((t) => t > position + 0.01) ?? stops[stops.length - 1];
  const at = stops.findLastIndex((t) => t < position - 0.01);
  return stops[Math.max(at, 0)];
}

export function chapterStops(chapters: number[], stops: number[]) {
  return chapters.map(
    (t) => stops.find((stop) => stop >= t) ?? stops[stops.length - 1],
  );
}

// スクロールバーは章の長さに関わらず8区間。Reactの再描画をフレームごとに行わない。
export function progress(
  input: TourInput,
  chapters: number[],
  chapter: number,
  t: number,
) {
  const end = chapters[chapter + 1];
  const portion = end
    ? Math.max(0, (t - chapters[chapter]) / (end - chapters[chapter]))
    : 1;
  const played =
    (((chapter + portion) * 100) / chapters.length).toFixed(2) + '%';
  if (input.played === played) return;
  input.played = played;
  input.track?.style.setProperty('--played', played);
}

// 画面下にフッターが現れる量も、操作パネルとカメラの余白に含める。
export function footerOffset(root: HTMLElement, h: number, bottom: number) {
  const offset = Math.max(0, Math.round(h - bottom));
  const value = offset + 'px';
  if (root.style.getPropertyValue('--footer') !== value)
    root.style.setProperty('--footer', value);
  return offset;
}

export function rotationKeys(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  move: (x: number, y: number) => void,
) {
  canvas.addEventListener(
    'keydown',
    (event) => {
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        canvas.dataset.free !== 'true'
      )
        return;
      const index = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(
        event.key,
      );
      if (index === -1) return;
      event.preventDefault();
      const step = event.shiftKey ? 40 : 16;
      move([-step, step, 0, 0][index], [0, 0, -step, step][index]);
    },
    { signal },
  );
}

/** 実際の操作パネルの外側を、最終カットで製品に使える領域とする。 */
export function productFrame(
  root: HTMLElement,
  w: number,
  h: number,
  footer: number,
) {
  const panel = root.querySelector<HTMLElement>('[data-controls]');
  const nav = root.querySelector('nav');
  if (!panel || !nav) return null;
  const portrait = w / h <= 1.1;
  const left = portrait ? 0 : panel.offsetLeft + panel.offsetWidth;
  const top = 70 + footer;
  const bottom = portrait ? panel.offsetTop : nav.offsetTop;
  return {
    width: w - left,
    height: Math.max(1, bottom - top),
    x: (w + left) * 0.5,
    y: (top + bottom) * 0.5,
  };
}
