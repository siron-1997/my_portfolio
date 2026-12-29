'use client';

import {
  type CSSProperties,
  memo,
  useEffect,
  useEffectEvent,
  useRef,
} from 'react';

import {
  buttonGroup,
  debugPanel,
  useControls,
  type useCreateStore,
} from '@/components/home/World/debug';
import { IS_DEV } from '@/constants/common';
import { HOME_WORLD_DEBUG_RAIN_CONTROLS as presets } from '@/constants/home';
import { useWindowSize } from '@/hooks';
import s from '@/styles/home.module.css';
import type { SceneWeather } from '@/types/api';
import { crosswind, rainRate } from '@/utils/world/climate';
import { drawRain, rainCount, rainField } from '@/utils/world/rain';
import {
  createBeadShapes,
  windowDropCount,
  windowDrops,
} from '@/utils/world/windowDrops';

type Props = {
  compact: boolean;
  currentWeatherData: SceneWeather | null;
  levaStore: ReturnType<typeof useCreateStore>;
  isInsideRoom: boolean;
};

function automaticRain(count: number) {
  return {
    '雨.debugVisible': count > 0,
    '雨.debugRainAmount': count,
    '雨.debugLineWidth': presets.lineWidth.value,
    '雨.debugLength': presets.length.value,
    '雨.debugXSpeed': presets.xSpeed.value,
    '雨.debugYSpeed': presets.ySpeed.value,
    '雨.debugOpacity': presets.opacity.value,
    '雨.glass': true,
    '雨.beadSize': 1,
    '雨.blur': 6,
  };
}

const Rain = memo(function Rain({
  compact,
  currentWeatherData,
  levaStore,
  isInsideRoom,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shapes = useRef<ReturnType<typeof createBeadShapes> | null>(null);
  const { width, height } = useWindowSize();
  const rate = rainRate(currentWeatherData);
  const count = rainCount(rate, width, height, compact);
  const {
    debugVisible = count > 0,
    debugRainAmount = count,
    debugLineWidth = presets.lineWidth.value,
    debugLength = presets.length.value,
    debugXSpeed = presets.xSpeed.value,
    debugYSpeed = presets.ySpeed.value,
    debugOpacity = presets.opacity.value,
    glass = true,
    beadSize = 1,
    blur = 6,
  } = useControls(
    '雨',
    {
      debugVisible: { ...presets.visible, value: count > 0 },
      debugRainAmount: { ...presets.rainAmount, value: count },
      debugLineWidth: presets.lineWidth,
      debugLength: presets.length,
      debugXSpeed: presets.xSpeed,
      debugYSpeed: presets.ySpeed,
      debugOpacity: presets.opacity,
      glass: { label: '画面の水滴', value: true },
      beadSize: {
        label: '水滴の大きさ（倍）',
        value: 1,
        min: 0.4,
        max: 2,
        step: 0.1,
      },
      blur: {
        label: '背景のぼかし（px）',
        value: 6,
        min: 0,
        max: 14,
        step: 0.5,
      },
      雨の設定: buttonGroup({
        リセット: () => levaStore?.set(automaticRain(count), false),
      }),
    },
    { collapsed: debugPanel() !== 'rain' },
    { store: levaStore },
    [count],
  );

  useEffect(() => {
    if (IS_DEV) levaStore?.set(automaticRain(count), false);
  }, [levaStore, count]);

  const amount = Math.min(compact ? 1200 : 3000, debugRainAmount);
  const visible = debugVisible && amount > 0 && !isInsideRoom;
  const beads = windowDropCount(amount, compact);
  const wet = Math.min(1.35, Math.sqrt(rate > 0 ? rate / 3.5 : amount / 875));
  const wind = crosswind(currentWeatherData) + debugXSpeed;
  // Read slider and weather changes without reseeding the whole field.
  const settings = useEffectEvent(() => ({
    wind,
    rate,
    wet,
    speed: debugYSpeed,
    thickness: debugLineWidth,
    length: debugLength,
    opacity: debugOpacity * (glass ? 0.22 : 1),
    glass,
    beadSize,
  }));
  useEffect(() => {
    const canvas = ref.current;
    if (!amount) shapes.current = null;
    if (!canvas || !visible || !width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(compact ? 1 : 1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const drops = rainField(amount, width, height);
    let lens: ReturnType<typeof windowDrops> | undefined;
    const layer = canvas.parentElement!;
    // The narrower portrait view reaches the room earlier. Clear the
    // blue glass tint before the warm light fills the screen.
    const clearAt = width < height ? 1.15 : 1.21;
    let lastFocus = -1;
    let frame = 0;
    let previous = performance.now();
    function draw(now: number) {
      const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000));
      previous = now;
      const options = settings();
      // Rack focus back to the door while approaching its opening.
      const focus = Math.max(
        0,
        Math.min(1, (clearAt - window.scrollY / height) / (clearAt - 0.69)),
      );
      if (focus !== lastFocus) {
        lastFocus = focus;
        layer.style.setProperty('--glass-focus', String(focus));
      }
      drawRain(ctx!, drops, width, height, options, now / 1000, dt);
      if (options.glass && focus > 0) {
        // Reuse the same 24 sprites across resizes and round trips through
        // the door. The simulated drops still belong to this viewport.
        shapes.current ??= createBeadShapes();
        lens ??= windowDrops(width, height, beads, shapes.current);
        lens(ctx!, dt, options.beadSize, options.wet, options.wind);
      }
      frame = requestAnimationFrame(draw);
    }
    draw(previous);
    return () => cancelAnimationFrame(frame);
  }, [width, height, amount, compact, visible, beads]);

  return (
    <div
      className={s.rain_container}
      hidden={isInsideRoom}
      aria-hidden="true"
      data-glass={visible && glass ? '' : undefined}
      style={
        {
          opacity: visible ? 1 : 0,
          '--wet': wet,
          '--glass-blur': Math.min(compact ? 4 : 14, blur * wet) + 'px',
        } as CSSProperties
      }
    >
      <canvas
        ref={ref}
        className={s.rain_canvas}
        data-rain=""
        data-wind={IS_DEV ? wind : undefined}
        data-drops={IS_DEV ? amount : undefined}
        data-beads={IS_DEV ? (visible && glass ? beads : 0) : undefined}
      />
    </div>
  );
});

export default Rain;
