import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { expect, test } from 'vitest';

const raw = readFileSync('public/models/rc_plane.glb');
const length = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + length).toString('utf8'));
const names: string[] = gltf.nodes.map(({ name }: { name: string }) => name);

/** 動きのデータのうち、指定した部品の値。at は 0（始まり）から 1（終わり） */
function sample(motion: string, part: string, path: string, at: number) {
  const { channels, samplers } = gltf.animations.find(
    ({ name }: { name: string }) => name === motion,
  );
  const { sampler } = channels.find(
    ({ target }: { target: { node: number; path: string } }) =>
      names[target.node] === part && target.path === path,
  );
  const accessor = gltf.accessors[samplers[sampler].output];
  const view = gltf.bufferViews[accessor.bufferView];
  const size = path === 'rotation' ? 4 : 3;
  const start =
    28 +
    length +
    (view.byteOffset ?? 0) +
    (accessor.byteOffset ?? 0) +
    Math.round((accessor.count - 1) * at) * size * 4;
  return Array.from({ length: size }, (_, i) => raw.readFloatLE(start + i * 4));
}

/** 動きの最初の山で、舵の後ろの縁（-Z）が動く量。x は左の翼側、y は上 */
function edge(motion: string, part: string) {
  const [x, y, z, w] = sample(motion, part, 'rotation', 0.25);
  return new Vector3(0, 0, -1).applyQuaternion(new Quaternion(x, y, z, w));
}

test('roll: ailerons oppose each other and each tail surface helps its own side', () => {
  const left = edge('AS_Roll', 'SM_AileronL').y;
  const right = edge('AS_Roll', 'SM_AileronR').y;
  /** 左へ傾くとき、左の舵は上、右の舵は下 */
  expect(left).toBeGreaterThan(0.2);
  expect(right).toBeLessThan(-0.2);
  expect(edge('AS_Roll', 'SM_TailplaneL').y).toBeGreaterThan(0.05);
  expect(edge('AS_Roll', 'SM_TailplaneR').y).toBeLessThan(-0.05);
});

test('pitch: both tail surfaces raise their rear edge together', () => {
  for (const side of ['L', 'R'])
    expect(edge('AS_Pitch', 'SM_Tailplane' + side).y).toBeGreaterThan(0.2);
});

test('yaw: both fins swing to the left together', () => {
  for (const side of ['L', 'R'])
    expect(edge('AS_Yaw', 'SM_Fin' + side).x).toBeGreaterThan(0.2);
});

test('gear: legs, doors and the rods between them move in one clip', () => {
  const turned = (part: string) => {
    const [a, b] = [0, 1].map(
      (at) =>
        new Quaternion(
          ...(sample('AS_Gear', part, 'rotation', at) as [
            number,
            number,
            number,
            number,
          ]),
        ),
    );
    return (a.angleTo(b) * 180) / Math.PI;
  };
  for (const leg of ['SM_MainLegL', 'SM_MainLegR', 'SM_NoseStrut'])
    expect(turned(leg)).toBeGreaterThan(80);
  for (const door of ['DoorOut', 'DoorIn', 'DoorNose'])
    for (const side of ['L', 'R'])
      expect(turned('SM_' + door + side)).toBeGreaterThan(40);
  const [from, to] = [0, 1].map(
    (at) =>
      new Vector3(...sample('AS_Gear', 'SM_DoorRodMainL', 'translation', at)),
  );
  expect(from.distanceTo(to)).toBeGreaterThan(0.005);
});

test('lights keep their colours and the page does not need transmission', () => {
  const colour = (name: string) =>
    gltf.extensions.KHR_lights_punctual.lights.find(
      (light: { name: string }) => light.name === 'Source_' + name,
    ).color as number[];
  const [leftRed, leftGreen] = colour('NavLeft');
  const [rightRed, rightGreen] = colour('NavRight');
  expect(leftRed).toBeGreaterThan(leftGreen);
  expect(rightGreen).toBeGreaterThan(rightRed);
  expect(gltf.extensionsUsed).not.toContain('KHR_materials_transmission');
});

test('exploded view: the 110 printed parts and the bought parts all have a direction', () => {
  const moving = gltf.nodes.filter(
    ({ extras }: { extras?: { explode?: number[] } }) => extras?.explode,
  );
  expect(moving.length).toBeGreaterThanOrEqual(110);
});
