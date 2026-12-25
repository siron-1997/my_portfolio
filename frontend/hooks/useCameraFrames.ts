import { useLayoutEffect, useState } from 'react';

import type { Frames } from '@/utils/world/work/framing';

export function useCameraFrames(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
) {
  const [layout, setLayout] = useState<{
    width: number;
    height: number;
    frames: Frames;
    debug: HTMLElement | null;
  }>();
  useLayoutEffect(() => {
    const layer = canvas.closest('[data-camera-layer]');
    const page = layer?.closest('main');
    if (!layer || !page) return;
    const debug = layer.querySelector<HTMLElement>('[data-frame-debug]');
    const regions = page.querySelectorAll<HTMLElement>('[data-frame]');
    function measure() {
      const origin = canvas.getBoundingClientRect();
      if (
        !width ||
        !height ||
        Math.abs(origin.width - width) > 1 ||
        Math.abs(origin.height - height) > 1
      )
        return;
      const frames: Partial<Frames> = {};
      for (const el of regions) {
        const scene = el.closest<HTMLElement>(
          'figure, #introduction, #controls',
        );
        if (!scene) return;
        const r = el.getBoundingClientRect();
        // The final pose is reached with the entire footer on screen.
        const footer =
          el.dataset.frame === 'controls'
            ? parseFloat(
                getComputedStyle(scene).getPropertyValue('--footer-height'),
              ) || 0
            : 0;
        if (!r.width || !r.height) return;
        frames[el.dataset.frame as keyof Frames] = {
          left: r.left - origin.left,
          top: r.top - scene.getBoundingClientRect().top - footer,
          width: r.width,
          height: r.height,
        };
      }
      if (frames.portal && frames.introduction && frames.controls)
        setLayout((previous) => {
          if (
            previous?.width === width &&
            previous.height === height &&
            previous.debug === debug &&
            (Object.keys(previous.frames) as (keyof Frames)[]).every((key) => {
              const a = previous.frames[key],
                b = frames[key]!;
              return (
                a.top === b.top &&
                a.left === b.left &&
                a.width === b.width &&
                a.height === b.height
              );
            })
          )
            return previous;
          return { width, height, frames: frames as Frames, debug };
        });
    }
    const observer = new ResizeObserver(measure);
    // GLB 読み込み中に Canvas だけが 0×0 になった場合も復帰時に再計測する。
    observer.observe(canvas);
    regions.forEach((el) => observer.observe(el));
    measure();
    return () => observer.disconnect();
  }, [canvas, width, height]);
  return layout?.width === width && layout.height === height
    ? layout
    : undefined;
}
