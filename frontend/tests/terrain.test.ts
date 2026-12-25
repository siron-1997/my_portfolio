import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import { expect, test, vi } from 'vitest';

import {
  TERRAIN_LEAVES_COLORS,
  TERRAIN_TRUNK_COLORS,
} from '@/constants/colors';
import { createTerrain, setTerrainHeight } from '@/utils/world/terrain';

test('地域ごとに木をまとめ、二重配置せず、個体ごとの変換・配色と影を維持する', () => {
  const source = new Group();
  const geometry = new BoxGeometry();
  const duplicate = new Group();
  duplicate.name = 'SM_Tree';
  duplicate.add(new InstancedMesh(geometry, new MeshStandardMaterial(), 3));
  source.add(duplicate);
  const trunk = new MeshStandardMaterial({ color: 0xaa5555 });
  trunk.name = 'M_TrunkA';
  const leaves = new MeshStandardMaterial();
  leaves.name = 'M_LeavesA';
  for (const [index, x] of [1, 3, 200].entries()) {
    const tree = new Group();
    tree.name = 'SM_Tree_A' + [7, 13, 42][index];
    tree.position.set(x, 2, 5);
    tree.rotation.y = 0.6;
    tree.scale.setScalar(1.5);
    const crown = new Mesh(geometry, leaves);
    crown.position.y = 3;
    tree.add(new Mesh(geometry, trunk), crown);
    source.add(tree);
  }
  source.updateMatrixWorld();
  const { scene, dispose } = createTerrain(source);
  expect(scene.children).toHaveLength(4);
  expect(scene.getObjectByName('SM_Tree')).toBeUndefined();
  for (const [name, palette, offset] of [
    [trunk.name, TERRAIN_TRUNK_COLORS, 0],
    [leaves.name, TERRAIN_LEAVES_COLORS, 1],
  ] as const) {
    const meshes = scene.children.filter(
      (o): o is InstancedMesh => o instanceof InstancedMesh && o.name === name,
    );
    expect(meshes.map((m) => m.count)).toEqual([2, 1]);
    expect(meshes[0].material).toBe(meshes[1].material);
    const mesh = meshes[0];
    expect(mesh.castShadow && mesh.receiveShadow).toBe(true);
    const matrix = new Matrix4();
    mesh.getMatrixAt(0, matrix);
    source.children[1].children[offset].matrixWorld.elements.forEach((v, i) =>
      expect(matrix.elements[i]).toBeCloseTo(v),
    );
    const color = new Color();
    mesh.getColorAt(0, color);
    const s = Math.sin((7 + offset) * 127.1 + 311.7) * 43758.5453;
    expect('#' + color.getHexString()).toBe(
      palette[Math.floor((s - Math.floor(s)) * palette.length)],
    );
  }
  const release = vi.fn();
  const shared = new Set<MeshStandardMaterial>();
  for (const item of scene.children) {
    if (item instanceof InstancedMesh) {
      item.addEventListener('dispose', release);
      shared.add(item.material);
    }
  }
  shared.forEach((material) => material.addEventListener('dispose', release));
  const onDispose = vi.fn();
  geometry.addEventListener('dispose', onDispose);
  trunk.addEventListener('dispose', onDispose);
  dispose();
  expect(release).toHaveBeenCalledTimes(6);
  expect(onDispose).not.toHaveBeenCalled();
  expect(trunk.color.getHex()).toBe(0xaa5555);
  expect(source.children).toHaveLength(4);
});

test('地形の高さが変わるたびに影を再生成し、同じ高さのリサイズでは再生成しない', () => {
  const models = new Group();
  const shadowMap = { needsUpdate: false };
  const invalidate = vi.fn();
  for (const y of [-0.4, -1.4, -0.4]) {
    setTerrainHeight(models, y, shadowMap, invalidate);
    expect(models.position.y).toBe(y);
    expect(shadowMap.needsUpdate).toBe(true);
    shadowMap.needsUpdate = false;
    setTerrainHeight(models, y, shadowMap, invalidate);
    expect(shadowMap.needsUpdate).toBe(false);
  }
  expect(invalidate).toHaveBeenCalledTimes(3);
});
