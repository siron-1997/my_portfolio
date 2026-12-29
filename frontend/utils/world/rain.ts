import { BREAK_POINTS } from '@/constants/common';
import {
  HOME_WORLD_RAIN_FALL_MULTIPLIER_BASE,
  HOME_WORLD_RAIN_FALL_MULTIPLIER_XS,
} from '@/constants/home';

export function rainCount(
  rate: number,
  width: number,
  height: number,
  compact: boolean,
) {
  const multiplier =
    width < BREAK_POINTS.XS
      ? HOME_WORLD_RAIN_FALL_MULTIPLIER_XS
      : HOME_WORLD_RAIN_FALL_MULTIPLIER_BASE;
  const area = Math.min(2.2, Math.max(0.45, (width * height) / (1440 * 810)));
  return Math.min(
    compact ? 1200 : 3000,
    Math.round(Math.max(0, rate) * multiplier * area),
  );
}

// Keep strokes at each depth in one batch. Distant drops are slower,
// shorter and finer in screen space. Speeds are in CSS pixels per second.
const margin = 120;
const spawnX = (width: number) => Math.random() * (width + margin * 2) - margin;
const layers = [
  { share: 0.56, speed: 425, width: 0.66, opacity: 0.4 },
  { share: 0.33, speed: 765, width: 0.94, opacity: 0.62 },
  { share: 0.11, speed: 1150, width: 1.38, opacity: 0.94 },
];

export function rainField(count: number, width: number, height: number) {
  let used = 0;
  return layers.map(({ share, ...layer }, index) => {
    const size =
      index === layers.length - 1 ? count - used : Math.round(count * share);
    used += size;
    return {
      ...layer,
      drops: Array.from({ length: size }, () => ({
        x: spawnX(width),
        y: Math.random() * (height + margin),
        speed: 0.78 + Math.random() * 0.45,
        exposure: 0.011 + Math.random() * 0.008,
        tilt: (Math.random() - 0.5) * 0.042,
      })),
    };
  });
}

type RainSettings = {
  rate: number;
  wind: number;
  speed: number;
  thickness: number;
  length: number;
  opacity: number;
};

export function drawRain(
  ctx: CanvasRenderingContext2D,
  field: ReturnType<typeof rainField>,
  width: number,
  height: number,
  settings: RainSettings,
  seconds: number,
  dt: number,
) {
  const weight = Math.min(1, Math.sqrt(settings.rate / 12));
  const scale = Math.min(1.36, Math.max(0.76, height / 810));
  const wind = Math.max(-22, Math.min(22, settings.wind));
  // Gusts pass across the view, with more drift in slower, finer rain.
  const gust = seconds * Math.sign(wind) * 1.76;
  const windSlope = wind * (0.033 + 0.004 * Math.sin(seconds * 1.08));
  const across = 4.2 / Math.max(1, width);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d7eaf7';
  for (const layer of field) {
    const velocity = layer.speed * scale * (0.76 + weight * 0.5);
    ctx.lineWidth =
      layer.width * settings.thickness * scale * (0.89 + 0.24 * weight);
    ctx.globalAlpha = settings.opacity * layer.opacity;
    ctx.beginPath();
    for (const drop of layer.drops) {
      const speed = velocity * drop.speed;
      const dy = dt * speed * settings.speed;
      const local = 1 + 0.17 * Math.sin(drop.x * across - gust + layer.width);
      const angle = (windSlope * local) / drop.speed + drop.tilt;
      const trace = speed * settings.length * drop.exposure;
      drop.x += dy * angle;
      drop.y += dy;
      if (drop.x < -margin) drop.x += width + margin * 2;
      if (drop.x > width + margin) drop.x -= width + margin * 2;
      if (drop.y > height + margin) {
        drop.y -= height + margin;
        drop.x = spawnX(width);
      }
      ctx.moveTo(drop.x - angle * trace, drop.y - trace);
      ctx.lineTo(drop.x, drop.y);
    }
    ctx.stroke();
  }
}
