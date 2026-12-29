// Coordinates are CSS pixels at an 810px reference height. The glass and
// airborne rain share wind, but adhesion limits the drift on a vertical pane.
export type Bead = {
  x: number;
  y: number;
  radius: number;
  shape: number;
  aspect: number;
  alpha: number;
};

type Drop = Bead & {
  vx: number;
  vy: number;
  age: number;
  life: number;
  pin: number;
  hold: number;
  drag: number;
  drift: number;
  run: number;
  impact: number;
  lastX: number;
  lastY: number;
  residue: number;
};

type Trace = {
  x: number;
  y: number;
  endX: number;
  endY: number;
  width: number;
  bead: number;
  age: number;
};

const step = 1 / 60;
const maxRadius = 21;
// Two contacting beads always lie in the same or adjacent cells.
const cell = maxRadius * 2;
const contact = 0.81;

// For similarly shaped caps the volume is proportional to radius cubed.
// Move the contact patch toward the larger drop and conserve momentum.
function absorb(a: Drop, b: Drop) {
  const wasPinned = a.radius <= a.pin;
  const volume = a.radius ** 3 + b.radius ** 3;
  const share = b.radius ** 3 / volume;
  a.x += (b.x - a.x) * share;
  a.y += (b.y - a.y) * share;
  a.vx += (b.vx - a.vx) * share;
  a.vy += (b.vy - a.vy) * share;
  a.radius = Math.min(maxRadius, Math.cbrt(volume));
  a.impact = Math.max(a.impact, Math.min(1, share * 3));
  if (a.radius > a.pin && (wasPinned || share > 0.12))
    a.hold = Math.min(a.hold, 0.09);
  a.life = Math.max(a.life, a.age + 2);
}

export function glassField(
  width: number,
  height: number,
  count: number,
  seed = 793,
) {
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const active = Math.ceil(count * 0.081);
  const cols = Math.ceil(width / cell) + 2;
  const rows = Math.ceil(height / cell) + 2;
  const heads = new Int32Array(cols * rows);
  const next = new Int32Array(count);
  const trails: Trace[] = [];
  // A cached backdrop contains just the pinned mist. When a large drop picks
  // up a pinhead, touch only the old footprint and its eventual replacement.
  const erased: Bead[] = [];
  const deposited: Bead[] = [];

  function spawn(fine: boolean, initial = false): Drop {
    let x = random(),
      y = random();
    if (fine && random() < 0.22) {
      x = (x < 0.5 ? 0.18 : 0.74) + (random() + random() - 1) * 0.18;
      y = (y < 0.5 ? 0.26 : 0.68) + (random() + random() - 1) * 0.26;
    }
    // Avoid a sharp rectangular gap around the title and the doorway.
    const edge = Math.min(
      Math.hypot((x - 0.5) / 0.092, (y - 0.645) / 0.245),
      Math.hypot((x - 0.5) / 0.211, (y - 0.14) / 0.127),
    );
    const strength = Math.min(1, Math.max(0, (edge - 0.35) * 1.4));
    const radius =
      (fine ? 0.76 + random() ** 2.65 * 4.93 : 3.2 + random() ** 2.2 * 11.8) *
      (0.32 + 0.68 * strength);
    x *= width;
    y *= height;
    const life = fine ? 70 + random() * 100 : 12 + random() * 15;
    return {
      x,
      y,
      radius,
      shape: Math.floor(random() * 6),
      alpha: (0.74 + 0.26 * random()) * (0.62 + 0.38 * strength),
      aspect: 0.8 + random() * 0.44,
      age: initial ? random() * life * 0.9 : 0,
      life,
      vx: 0,
      vy: 0,
      pin: 7.2 + random() * 6,
      hold: (initial ? 0 : 0.24) + random() * (initial ? 4 : 2.1),
      drag: 0,
      drift: 0,
      run: 0,
      impact: initial ? 0 : 1,
      lastX: x,
      lastY: y,
      residue: radius * (1.7 + random() * 2),
    };
  }

  const drops = Array.from({ length: count }, (_, i) =>
    spawn(i >= active, true),
  );
  function retire(index: number) {
    const d = drops[index];
    if (index >= active) erased.push({ ...d });
    d.radius = 0;
    d.age = -0.15 - random() * 1.7;
  }
  function move(d: Drop, wet: number, wind: number) {
    d.impact *= 0.83;
    d.hold -= step;
    const sliding = d.vy > 2;
    if (!sliding) {
      // Accumulation on the glass is slow. Touching a neighbour can
      // overcome surface tension much earlier than growth alone.
      d.radius = Math.min(
        maxRadius,
        d.radius + step * wet * (0.09 + 0.23 * wet),
      );
    }
    // A moving contact line takes less force to keep going than to unpin.
    const threshold = d.pin * (sliding ? 0.72 : 1);
    if (d.run <= 0 && d.hold <= 0 && d.radius > threshold) {
      // A short irregular stretch of the glass shares friction and slope.
      d.run = 13 + random() * 51;
      d.drag = 0.65 + random() * 0.51;
      d.drift = (random() - 0.5) * 0.39;
      if (sliding && random() < 0.24 && d.radius < d.pin * 1.42)
        d.hold = 0.14 + random() * 0.66;
    }
    const excess = Math.max(0, d.radius - threshold);
    const target =
      d.hold > 0 || excess === 0
        ? 0
        : (24 + Math.min(255, excess * 33)) * d.drag;
    d.vy += (target - d.vy) * (target === 0 ? 0.22 : 0.098);
    d.vx += (d.vy * (d.drift + wind * 0.003) - d.vx) * 0.14;
    if (d.vy < 0.55) {
      d.vx = d.vy = 0;
      d.lastX = d.x;
      d.lastY = d.y;
      return;
    }
    const dy = d.vy * step;
    d.x += d.vx * step;
    d.y += dy;
    d.run -= dy;
    // Water left on the pane slows a run until the bead pins again.
    d.radius = Math.max(1, d.radius - dy * (0.012 + 0.006 * d.drag));
    const distance = Math.hypot(d.x - d.lastX, d.y - d.lastY);
    if (distance < Math.max(3, d.radius * 0.39)) return;
    d.residue -= distance;
    const bead = d.residue <= 0 ? d.radius * (0.08 + 0.18 * random()) : 0;
    if (bead) d.residue = d.radius * (1.3 + random() * 3.8);
    trails.push({
      x: d.lastX,
      y: d.lastY,
      endX: d.x,
      endY: d.y,
      width: d.radius * (0.24 + 0.14 * d.drag),
      bead,
      age: 0,
    });
    d.lastX = d.x;
    d.lastY = d.y;
  }

  function tick(wet: number, wind: number) {
    let kept = 0;
    for (const t of trails) {
      t.age += step;
      if (t.age < (t.bead ? 2.45 : 1.05)) trails[kept++] = t;
    }
    trails.length = kept;
    heads.fill(-1);
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const fine = i >= active;
      if (!d.radius) {
        // Impacts on a dry patch arrive sooner in a downpour.
        d.age += step * (0.28 + 0.84 * wet);
        if (d.age < 0) continue;
        Object.assign(d, spawn(fine));
        if (fine) deposited.push(d);
      }
      d.age += step;
      if (!fine) move(d, wet, wind);
      if (
        d.y > height + d.radius * 2 ||
        d.x < -d.radius ||
        d.x > width + d.radius ||
        (d.age > d.life && d.vy < 1)
      ) {
        retire(i);
        continue;
      }
      const key =
        (1 + Math.floor(d.y / cell)) * cols + 1 + Math.floor(d.x / cell);
      next[i] = heads[key];
      heads[key] = i;
    }
    // Only large beads move. Check their local neighbours once per pair,
    // including the fine mist that would otherwise show through their paths.
    for (let i = 0; i < active; i++) {
      const a = drops[i];
      if (!a.radius) continue;
      const cx = Math.floor(a.x / cell) + 1;
      const cy = Math.floor(a.y / cell) + 1;
      neighbours: for (
        let y = Math.max(0, cy - 1);
        y <= Math.min(rows - 1, cy + 1);
        y++
      ) {
        for (
          let x = Math.max(0, cx - 1);
          x <= Math.min(cols - 1, cx + 1);
          x++
        ) {
          for (let j = heads[y * cols + x]; j > i; j = next[j]) {
            const b = drops[j];
            if (!b.radius) continue;
            const dx = b.x - a.x,
              dy = b.y - a.y;
            if (dx * dx + dy * dy > ((a.radius + b.radius) * contact) ** 2)
              continue;
            if (j < active && b.radius > a.radius) {
              absorb(b, a);
              retire(i);
              break neighbours;
            }
            absorb(a, b);
            retire(j);
          }
        }
      }
    }
  }

  // Advance in fixed steps so coalescence is independent of display refresh.
  let remaining = 0;
  function advance(dt: number, wet: number, wind: number) {
    erased.length = deposited.length = 0;
    remaining += Math.min(0.1, dt);
    while (remaining + 1e-9 >= step) {
      tick(wet, Math.max(-22, Math.min(22, wind)));
      remaining -= step;
    }
  }
  return { drops, active, trails, deposited, erased, advance };
}
