import { type Bead, glassField } from '@/utils/world/glassWater';

// Glass is rendered on the existing rain canvas. Cache small optical sprites
// instead of reading pixels back from the WebGL scene on every frame.
function beadShape(index: number, extension: number) {
  const sprite = document.createElement('canvas');
  sprite.width = 100;
  sprite.height = 144;
  const g = sprite.getContext('2d')!;
  g.translate(50, 90);
  g.scale(35, 35);
  const lean = Math.sin(index * 1.9) * (0.32 - extension * 0.24);
  g.rotate(1.3 * lean);
  const top = -1.04 - extension * 0.87 - 0.14 * Math.cos(index * 3.5);
  const bend = 0.13 * Math.sin(index * 3);
  g.beginPath();
  g.moveTo(lean, top);
  g.bezierCurveTo(0.78 + lean, top + 0.015, 1.06 + bend, -0.25, 0.93, 0.28);
  g.bezierCurveTo(0.79, 0.87, 0.42, 1, -0.09, 0.98);
  g.bezierCurveTo(-0.84, 0.92, -1.12, 0.36, -0.91 - bend, -0.28);
  g.bezierCurveTo(-0.73, top + 0.32, lean - 0.46, top - 0.08, lean, top);
  g.closePath();

  // The inverted sky sits low in a bead, below the dark reflection of the canopy.
  const ink = g.createLinearGradient(0, top, 0.1, 1);
  ink.addColorStop(0, 'rgba(195,230,255,.76)');
  ink.addColorStop(0.061, 'rgba(4,19,43,.99)');
  ink.addColorStop(0.22, 'rgba(1,15,38,.93)');
  ink.addColorStop(0.49, 'rgba(8,38,67,.52)');
  ink.addColorStop(0.78, 'rgba(61,143,197,.5)');
  ink.addColorStop(0.93, 'rgba(180,226,255,.9)');
  ink.addColorStop(1, 'rgba(2,16,35,.91)');
  g.shadowColor = 'rgba(0,17,42,.75)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 4;
  g.fillStyle = ink;
  g.fill();
  g.shadowColor = 'transparent';
  g.save();
  g.clip();
  const edge = 0.11 + Math.cos(index * 2.3) * 0.26;
  g.beginPath();
  g.moveTo(-1.15, 0.76);
  g.quadraticCurveTo(-0.6, edge - 0.28, -0.45, edge);
  g.quadraticCurveTo(-0.18, edge - 0.26, 0.18, edge + 0.025);
  g.bezierCurveTo(0.35, edge - 0.18, 0.69, edge + 0.33, 0.93, 0.56);
  g.lineTo(1, 1.1);
  g.lineTo(-1, 1.1);
  g.closePath();
  const sky = g.createRadialGradient(0.08, 0.81, 0, -0.08, 0.66, 1.05);
  sky.addColorStop(0, 'rgba(247,254,255,.99)');
  sky.addColorStop(0.39, 'rgba(202,239,255,.98)');
  sky.addColorStop(0.87, 'rgba(87,169,233,.26)');
  sky.addColorStop(1, 'rgba(52,134,211,0)');
  g.fillStyle = sky;
  g.fill();
  g.save();
  g.scale(1, Math.max(1, -top));
  const rim = g.createRadialGradient(-0.04, 0.04, 0.37, 0, 0.01, 1.04);
  rim.addColorStop(0, 'rgba(0,14,36,0)');
  rim.addColorStop(0.68, 'rgba(0,13,44,.23)');
  rim.addColorStop(0.91, 'rgba(1,10,26,.77)');
  rim.addColorStop(1, 'rgba(147,222,255,.23)');
  g.fillStyle = rim;
  g.fillRect(-1.2, -2.4, 2.4, 3.6);
  g.restore();
  g.restore();
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-0.69, 0.03);
  g.quadraticCurveTo(-0.65, -0.34, -0.52, -0.39);
  g.strokeStyle = 'rgba(199,234,255,.76)';
  g.lineWidth = 0.064;
  g.stroke();
  g.beginPath();
  g.arc(0.42 + lean * 0.4, 0.44 + bend, 0.114, 0, Math.PI * 2);
  g.fillStyle = '#f8fdff';
  g.fill();
  g.beginPath();
  g.arc(0.58, -0.16, 0.047, 0, Math.PI * 2);
  g.fill();
  return sprite;
}

export function windowDropCount(particles: number, compact: boolean) {
  if (particles <= 0) return 0;
  return Math.min(
    compact ? 650 : 4200,
    Math.round(54 + Math.sqrt(particles) * 77),
  );
}

// Optical sprites use fixed pixel dimensions. They are independent of the
// viewport, the positions of the drops and the current precipitation rate.
export function createBeadShapes() {
  return Array.from({ length: 6 }, (_, i) =>
    Array.from({ length: 4 }, (_, j) => beadShape(i, j / 3)),
  );
}

export function windowDrops(
  width: number,
  height: number,
  count: number,
  shapes: ReturnType<typeof createBeadShapes>,
) {
  const scale = Math.min(1.4, Math.max(0.66, height / 810));
  const w = width / scale,
    h = height / scale;
  const pane = glassField(w, h, count, Math.floor(Math.random() * 0x100000000));

  // The pinhead layer stays cached until a collision or a new impact.
  const mist = document.createElement('canvas');
  const res = Math.min(1, 1600 / width);
  mist.width = Math.ceil(width * res);
  mist.height = Math.ceil(height * res);
  const fine = mist.getContext('2d')!;
  fine.scale(mist.width / w, mist.height / h);
  let cachedSize = 0;

  function paint(
    ctx: CanvasRenderingContext2D,
    d: Bead,
    size: number,
    slip = 0,
    impact = 0,
    fade = 1,
    shear = 0,
  ) {
    const r = d.radius * size;
    const rx = r * (1 + 0.19 * impact - 0.1 * slip);
    const ry = r * d.aspect * (1 - 0.14 * impact + 0.14 * slip);
    ctx.globalAlpha = d.alpha * fade;
    if (shear) {
      // Tilt the trailing neck about the centre without shifting the tip.
      ctx.save();
      ctx.transform(1, 0, shear, 1, -d.y * shear, 0);
    }
    ctx.drawImage(
      shapes[d.shape][Math.round(slip * 3)],
      d.x - (rx * 50) / 35,
      d.y - (ry * 90) / 35,
      (rx * 100) / 35,
      (ry * 144) / 35,
    );
    if (shear) ctx.restore();
  }
  function refreshMist(size: number) {
    if (cachedSize !== size) {
      fine.clearRect(0, 0, w, h);
      for (let i = pane.active; i < pane.drops.length; i++) {
        const d = pane.drops[i];
        if (d.radius > 0) paint(fine, d, size);
      }
      cachedSize = size;
      return;
    }
    for (const d of pane.erased) {
      const r = d.radius * size * 1.37 + 1;
      fine.clearRect(d.x - r, d.y - r * d.aspect, r * 2, r * 2 * d.aspect);
    }
    for (const d of pane.deposited) if (d.radius > 0) paint(fine, d, size);
  }

  return (
    ctx: CanvasRenderingContext2D,
    dt: number,
    size: number,
    wet: number,
    wind: number,
  ) => {
    pane.advance(dt, wet, wind);
    refreshMist(size);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.globalAlpha = 1;
    ctx.drawImage(mist, 0, 0, w, h);
    // Fill continuous ribbons in two passes. Their edges recede with age.
    // fill() closes each subpath implicitly. Avoid closing hundreds of
    // individual segments while the shared path is still being built.
    for (let side = 0; side < 2; side++) {
      ctx.fillStyle = side ? '#daefff' : '#051d31';
      ctx.globalAlpha = side ? 0.22 : 0.13;
      ctx.beginPath();
      for (const t of pane.trails) {
        if (t.age >= 1.05) continue;
        const width = t.width * size * (1 - t.age / 1.05);
        const left = width * 0.5,
          right = side ? -width * 0.26 : left;
        ctx.moveTo(t.x - left, t.y);
        ctx.lineTo(t.x + right, t.y);
        ctx.lineTo(t.endX + right, t.endY);
        ctx.lineTo(t.endX - left, t.endY);
      }
      ctx.fill();
    }
    for (const t of pane.trails) {
      if (t.bead) {
        const r = t.bead * size;
        ctx.globalAlpha = 0.85 * Math.min(1, (2.45 - t.age) * 0.83);
        ctx.drawImage(
          shapes[0][0],
          t.x - r * 1.43,
          t.y - r * 2.57,
          r * 2.86,
          r * 4.11,
        );
      }
    }
    for (let i = 0; i < pane.active; i++) {
      const d = pane.drops[i];
      if (!d.radius) continue;
      const slip = Math.min(1, d.vy / 180);
      const fade = Math.min(
        1,
        d.age * 16,
        Math.max(slip, (d.life - d.age) * 2),
      );
      paint(ctx, d, size, slip, d.impact, fade, d.vx / Math.max(38, d.vy));
    }
    ctx.restore();
  };
}
