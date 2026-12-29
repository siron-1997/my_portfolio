import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { expect, test } from 'vitest';

const raw = readFileSync('public/models/rc_plane.glb');
const length = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + length).toString('utf8'));

/** 動きの最初の山で、舵の後ろの縁（-Z）が動く量。x は左の翼側、y は上 */
function edge(clip: string) {
  const { channels, samplers } = gltf.animations.find(
    ({ name }: { name: string }) => name === `AS_${clip}_S_N`,
  );
  const { sampler } = channels.find(
    ({ target }: { target: { path: string } }) => target.path === 'rotation',
  );
  const accessor = gltf.accessors[samplers[sampler].output];
  const view = gltf.bufferViews[accessor.bufferView];
  const at =
    28 +
    length +
    (view.byteOffset ?? 0) +
    (accessor.byteOffset ?? 0) +
    Math.round(accessor.count / 4) * 16;
  const q = [0, 4, 8, 12].map((i) => raw.readFloatLE(at + i));
  return new Vector3(0, 0, -1).applyQuaternion(
    new Quaternion(q[0], q[1], q[2], q[3]),
  );
}

test('roll: ailerons oppose each other and each tail surface helps its own side', () => {
  const [left, right] = [edge('AileronR').y, edge('AileronL').y];
  expect(left * right).toBeLessThan(0);
  expect(left * edge('AileronHR').y).toBeGreaterThan(0);
  expect(right * edge('AileronHL').y).toBeGreaterThan(0);
});

test('pitch: wing and tail surfaces move together', () => {
  const all = [
    'HorizontalStabilizerAL',
    'HorizontalStabilizerAR',
    'HorizontalStabilizerL',
    'HorizontalStabilizerR',
  ].map((clip) => Math.sign(edge(clip).y));
  expect(new Set(all).size).toBe(1);
});

test('yaw: both rudders swing to the same side', () => {
  expect(
    edge('VerticalStabilizerL').x * edge('VerticalStabilizerR').x,
  ).toBeGreaterThan(0);
});
