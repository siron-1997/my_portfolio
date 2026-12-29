import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

import { chapters, SNAP_AT } from '../app/(pages)/works/3d/ar400/timeline';

const raw = readFileSync('public/models/ar400.glb');
const length = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + length).toString('utf8'));
function samples(index: number) {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  return new Float32Array(
    raw.buffer,
    raw.byteOffset + 28 + length + view.byteOffset,
    view.byteLength / 4,
  );
}
function z(name: string, seconds: number) {
  const clip = gltf.animations.find(
    (a: { name: string }) => a.name === 'AS_' + name + '_S_N',
  );
  const { input, output } = clip.samplers[0];
  const times = samples(input),
    values = samples(output);
  const i = times.findIndex((t) => t >= seconds - 0.0001);
  expect(i).toBeGreaterThanOrEqual(0);
  return values[3 * i + 2];
}
test('AR400 has independent NLA motion for the five moving layers, fittings and two assemblies', () => {
  expect(chapters).toHaveLength(8);
  expect(gltf.animations).toHaveLength(31);
  expect(
    gltf.nodes.filter((n: { name: string }) => n.name.startsWith('SM_')),
  ).toHaveLength(50);
  for (const clip of gltf.animations) {
    const times = samples(clip.samplers[0].input);
    expect(times.every((t, i) => !i || t > times[i - 1])).toBe(true);
    expect(times.at(-1)).toBe(26);
  }
  expect(z('OuterTop', 11.96) - z('OuterTop', 0)).toBeCloseTo(110);
  expect(z('PolarizerFilm', 11.96) - z('PolarizerFilm', 0)).toBeCloseTo(54);
  expect(z('Magnet01', 16.96)).toBeCloseTo(z('Magnet01', 0));
  expect(z('FilterMove', 2 * SNAP_AT)).toBeCloseTo(10.4);
  expect(z('FilterMove', 2 * SNAP_AT + 0.1)).toBeCloseTo(0);
  expect(z('FilterMove', 26)).toBeCloseTo(95);
});
test('AR400 embeds maps and keeps the print and housing UV sets separate', () => {
  expect(gltf.images).toHaveLength(7);
  for (const image of gltf.images) expect(image.mimeType).toBe('image/webp');
  for (const [name, channel] of [
    ['M_RHousing', 1],
    ['M_PrintHousing', 0],
    ['M_SPrintedFrame', 0],
  ]) {
    const m = gltf.materials.find((m: { name: string }) => m.name === name);
    expect(m.normalTexture.texCoord).toBe(channel);
    expect(m.pbrMetallicRoughness.metallicRoughnessTexture.texCoord).toBe(
      channel,
    );
  }
});
