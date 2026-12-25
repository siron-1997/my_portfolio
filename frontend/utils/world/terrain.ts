import {
  type BufferGeometry,
  Color,
  type Group,
  InstancedMesh,
  type Matrix4,
  Mesh,
  MeshStandardMaterial,
} from 'three';

import {
  TERRAIN_LEAVES_COLORS,
  TERRAIN_TRUNK_COLORS,
} from '@/constants/colors';
import {
  HOME_WORLD_TERRAIN_INSTANCED_TREE_NAME,
  HOME_WORLD_TERRAIN_MATERIAL_LEAVES,
  HOME_WORLD_TERRAIN_MATERIAL_TRUNK,
  HOME_WORLD_TERRAIN_TREE_NODE_PATTERN,
  HOME_WORLD_TERRAIN_TREE_SEED_PATTERN,
} from '@/constants/home';

/** BakeShadows が保持する深度はワールド座標に依存する。地形移動後の一度だけ更新する。 */
export function setTerrainHeight(
  models: Group,
  y: number,
  shadowMap: { needsUpdate: boolean },
  invalidate: () => void,
) {
  if (models.position.y === y) return;
  models.position.y = y;
  shadowMap.needsUpdate = true;
  invalidate();
}

// Geo_Terrain の地域単位で視錐台カリングを残す。
const CELL_SIZE = 35;

function treeColor(seed: number, leaves: boolean) {
  const palette = leaves ? TERRAIN_LEAVES_COLORS : TERRAIN_TRUNK_COLORS;
  const s = Math.sin((seed + (leaves ? 1 : 0)) * 127.1 + 311.7) * 43758.5453;
  return new Color(palette[Math.floor((s - Math.floor(s)) * palette.length)]);
}

/** 地形の直下には木が個別配置と一括配置の両方で格納されている。 */
export function createTerrain(source: Group) {
  const scene = source.clone(false);
  const batches = new Map<
    string,
    {
      geometry: BufferGeometry;
      material: MeshStandardMaterial;
      instances: { matrix: Matrix4; color: Color }[];
    }
  >();
  const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  for (const node of source.children) {
    // 個体番号が残っている個別配置を使い、GLB の重複分は描画しない。
    if (node.name === HOME_WORLD_TERRAIN_INSTANCED_TREE_NAME) continue;
    if (!HOME_WORLD_TERRAIN_TREE_NODE_PATTERN.test(node.name)) {
      scene.add(node.clone());
      continue;
    }
    const seed = Number(
      node.name.match(HOME_WORLD_TERRAIN_TREE_SEED_PATTERN)?.[0],
    );
    const cell = [
      Math.floor(node.position.x / CELL_SIZE),
      Math.floor(node.position.z / CELL_SIZE),
    ];
    for (const part of node.children) {
      if (
        !(part instanceof Mesh) ||
        !(part.material instanceof MeshStandardMaterial)
      )
        continue;
      const original = part.material;
      const matrix = node.matrix.clone().multiply(part.matrix);
      if (
        original.name !== HOME_WORLD_TERRAIN_MATERIAL_TRUNK &&
        original.name !== HOME_WORLD_TERRAIN_MATERIAL_LEAVES
      ) {
        const extra = part.clone();
        extra.applyMatrix4(node.matrix);
        scene.add(extra);
        continue;
      }
      let material = materials.get(original);
      if (!material) {
        material = original.clone();
        // instanceColor はベース色と乗算される。
        material.color.set(0xffffff);
        materials.set(original, material);
      }
      const key = [...cell, part.geometry.id, original.uuid].join('/');
      let batch = batches.get(key);
      if (!batch) {
        batch = { geometry: part.geometry, material, instances: [] };
        batches.set(key, batch);
      }

      batch.instances.push({
        matrix,
        color: treeColor(
          seed,
          original.name === HOME_WORLD_TERRAIN_MATERIAL_LEAVES,
        ),
      });
    }
  }
  const trees: InstancedMesh[] = [];
  for (const { geometry, material, instances } of batches.values()) {
    const mesh = new InstancedMesh(geometry, material, instances.length);
    mesh.name = material.name;
    instances.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    trees.push(mesh);
    scene.add(mesh);
  }
  return {
    scene,
    dispose() {
      trees.forEach((mesh) => mesh.dispose());
      materials.forEach((material) => material.dispose());
    },
  };
}
