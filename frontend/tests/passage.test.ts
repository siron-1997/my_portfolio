import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import {
  type InstancedMesh,
  LinearSRGBColorSpace,
  Matrix3,
  type Mesh,
  PointLight,
  Texture,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, test } from 'vitest';

import { doorway } from '@/components/home/World/doorway';
import { passageMaterials } from '@/components/home/World/passageMaterials';
import {
  crosswind,
  previewWeather,
  rainRate,
  sceneClimate,
  seasonFor,
  seasons,
} from '@/utils/world/climate';
import { glassField } from '@/utils/world/glassWater';
import {
  advanceLightning,
  lightningDefaults,
  lightningState,
} from '@/utils/world/lightning';
import { END, samplePassage, throughDoor } from '@/utils/world/passage';
import { drawRain, rainCount, rainField } from '@/utils/world/rain';
import { windowDropCount } from '@/utils/world/windowDrops';

const study = process.env.HOME_STUDY_DIR;
const assets = study ?? 'public/models/gltf';
const bytes = readFileSync(assets + '/Home_Passage.glb');
const { scene } = await new GLTFLoader().parseAsync(
  Uint8Array.from(bytes).buffer,
  '',
);
const find = (name: string) => scene.getObjectByName(name)!;
const keys = find('Hinge').userData.Landscape as number[];
const projection = find('Terrain').userData.shadowProjection as number[];

test('Blender export keeps the river, landscape and door, with a light and no visible lamp', () => {
  const geometry = (name: string) => (find(name) as Mesh).geometry;
  for (const [name, triangles] of Object.entries({
    Terrain: 2961,
    River: 204,
    Leaf: 224,
    Frame: 32,
  })) {
    expect(geometry(name).index!.count / 3).toBe(triangles);
  }
  expect(geometry('River').attributes.uv.count).toBe(
    geometry('River').attributes.position.count,
  );
  const uv = geometry('River').attributes.uv;
  const along = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
  expect(Math.max(...along) - Math.min(...along)).toBeGreaterThan(100);
  const lights: PointLight[] = [];
  scene.traverse((node) => {
    if (node instanceof PointLight) lights.push(node);
  });
  expect(lights).toHaveLength(1);
  expect(lights[0].color.getHex()).toBe(0xdda862);
  expect(lights[0].intensity).toBeCloseTo(120);
  expect(find('Lamp')).toBeUndefined();
  expect(find('Rays')).toBeUndefined();
  const book = JSON.parse(find('Sun').userData.palettes);
  for (const season of seasons) {
    for (const time of ['lunch', 'evening', 'night', 'rain']) {
      expect(book[season][time].depth).toHaveLength(4);
      expect(book[season][time].east).toBeGreaterThan(0);
    }
  }
});

test('every planting point has a trunk extending into its crown', () => {
  const xyz = (x: number, y: number, z: number) =>
    [x, y, z].map((v) => Math.round(v * 1000)).join('/');
  const plan = find('TrunkInstances').userData.forestPlan;
  let points: string[] | undefined;
  if (study) {
    const sites: { position: number[] }[] = JSON.parse(
      readFileSync(study + '/trees.json', 'utf8'),
    );
    expect(plan).toBeTruthy();
    points = sites.map(({ position: [x, y, z] }) => xyz(x, z, -y));
  } else if (!plan) {
    // Keep the original coordinate check for the currently published forest.
    const placement: { trees: number[][]; trunks: number[][] } = JSON.parse(
      readFileSync('../tools/home/placement.json', 'utf8'),
    );
    points = [
      ...placement.trees.map(([x, y, z]) => xyz(x, y, z)),
      ...placement.trunks.map((m) => xyz(m[12], m[13], m[14])),
    ];
  }
  const stems: string[] = [];
  for (const [stem, foliage, originalCount] of [
    ['PineTrunkInstances', 'PineInstances', 858],
    ['TrunkInstances', 'CrownInstances', 50],
  ] as const) {
    const trunk = find(stem) as InstancedMesh;
    const crown = find(foliage) as InstancedMesh;
    const count = plan ? trunk.userData.treeCount : originalCount;
    expect(count).toBeGreaterThan(0);
    expect(crown.userData.forestPlan).toBe(plan);
    expect(trunk.count).toBe(count);
    expect(crown.count).toBe(count);
    expect(trunk.material).toMatchObject({ name: 'Bark' });
    expect(crown.material).toMatchObject({
      name: foliage === 'PineInstances' ? 'Needles' : 'Spruce',
    });
    if (plan)
      expect(crown.instanceMatrix.array).toEqual(trunk.instanceMatrix.array);
    trunk.geometry.computeBoundingBox();
    crown.geometry.computeBoundingBox();
    const wood = trunk.geometry.boundingBox!;
    const skirt = crown.geometry.boundingBox!.min.y;
    expect(wood.min.y).toBeLessThan(0);
    const a = trunk.instanceMatrix.array,
      b = crown.instanceMatrix.array;
    for (let i = 0; i < count * 16; i += 16) {
      stems.push(xyz(a[i + 12], a[i + 13], a[i + 14]));
      expect([a[i + 12], a[i + 14]]).toEqual([b[i + 12], b[i + 14]]);
      const bottom = b[i + 13] + skirt * b[i + 5];
      expect(bottom).toBeGreaterThan(a[i + 13]);
      expect(bottom).toBeLessThan(a[i + 13] + wood.max.y * a[i + 5]);
    }
  }
  expect(new Set(stems).size).toBe(stems.length);
  if (!study) {
    expect(plan).toBe('valley');
    expect(stems).toHaveLength(282);
  }
  if (points) expect(stems.sort()).toEqual(points.sort());
});

test('the ground bake covers every trunk and leaves the doorway clear', async () => {
  expect(projection).toHaveLength(9);
  const matrix = new Matrix3().fromArray(projection);
  const image = sharp(assets + '/Home_Passage_shade.png');
  expect((await image.metadata()).channels).toBe(1);
  const { data, info } = await image
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const shadeAt = (x: number, z: number) => {
    const p = new Vector3(x, z, 1).applyMatrix3(matrix);
    const col = Math.floor((p.x / p.z) * info.width);
    const row = Math.floor((1 - p.y / p.z) * info.height);
    return data[row * info.width + col];
  };
  for (const name of ['TrunkInstances', 'PineTrunkInstances']) {
    const stems = find(name) as InstancedMesh;
    const a = stems.instanceMatrix.array;
    for (let i = 0; i < stems.count * 16; i += 16) {
      expect(shadeAt(a[i + 12], a[i + 14])).toBeGreaterThan(0);
    }
  }
  const door = find('Door').position;
  expect(shadeAt(door.x, door.z)).toBe(0);
});

test('all canopy materials use the seasonal swatches supplied by Blender', () => {
  const source = find('Sun').userData.palettes;
  const mask = new Texture();
  for (const season of seasons) {
    const { materials, p } = passageMaterials(
      source,
      find('DoorLight') as PointLight,
      sceneClimate(season, 'lunch', null),
      find('Aperture') as Mesh,
      { mask, projection },
    );
    expect(materials.Ground.uniforms.treeShade.value).toBe(mask);
    const keys = new Set(Object.keys(materials));
    scene.traverse((node) => {
      if ('isMesh' in node) {
        const material = (node as Mesh).material;
        if (!Array.isArray(material))
          expect(keys.has(material.name)).toBe(true);
      }
    });
    for (const canopy of [materials.Spruce, materials.Needles]) {
      expect(canopy.uniforms.own.value.getHexString(LinearSRGBColorSpace)).toBe(
        p.tree,
      );
      expect(
        canopy.uniforms.highlight.value.getHexString(LinearSRGBColorSpace),
      ).toBe(p.highlight);
    }
    Object.values(materials).forEach((m) => m.dispose());
  }
});

test('the opening has a top-down UV gradient and matches the dark Works canvas', () => {
  const door = find('Aperture') as Mesh;
  const { position, uv } = door.geometry.attributes;
  expect(door.userData).toMatchObject({
    topColor: '1b0f4a',
    bottomColor: '05070b',
  });
  for (let i = 0; i < position.count; i++)
    expect(uv.getY(i)).toBe(position.getY(i) > 1 ? 0 : 1);
});

test('the same point light illuminates the aperture and the room after crossing', () => {
  const aperture = find('Aperture') as Mesh;
  const light = (find('DoorLight') as PointLight).clone();
  const night = doorway(aperture, light, 1.15);
  const noon = doorway(aperture, light, 0.25);
  const initial = night.material.uniforms;
  expect(initial.centre.value.x).toBeCloseTo(0.5);
  expect(initial.centre.value.y).toBeLessThan(0);
  expect(initial.strength.value).toBeGreaterThan(
    noon.material.uniforms.strength.value,
  );
  expect(night.background).not.toBe(noon.background);
  expect(night.background).toContain('linear-gradient(#1b0f4a, #05070b)');
  light.position.x += 0.5;
  light.position.z += light.position.z - night.planeZ;
  const moved = doorway(aperture, light, 1.15);
  expect(moved.material.uniforms.centre.value.x).toBeGreaterThan(0.5);
  expect(moved.material.uniforms.strength.value).toBeCloseTo(
    initial.strength.value / 4,
  );
  light.intensity = 0;
  const unlit = doorway(aperture, light, 1.15);
  expect(unlit.material.uniforms.strength.value).toBe(0);
  expect(unlit.background).not.toBe(moved.background);
  for (const scene of [night, noon, moved, unlit]) scene.material.dispose();
});

test('camera advances at a fixed FOV while the left hinge opens towards the viewer', () => {
  expect(keys).toHaveLength(141 * 5);
  for (const [scroll, z, degrees] of [
    [0, 31, 0],
    [0.55, 19, 14],
    [1.1, 1.8, 82],
    [1.3, -8.48, 100],
    [1.4, -13.4, 100],
  ]) {
    const pose = samplePassage(keys, scroll);
    expect(pose.z).toBeCloseTo(z);
    expect(pose.angle).toBeCloseTo((-degrees * Math.PI) / 180, 5);
  }
  let prev = Infinity;
  const fov = new Set<number>();
  for (let i = 0; i <= 1400; i++) {
    const pose = samplePassage(keys, i / 1000);
    if (pose.z >= prev) throw Error('Non-monotone camera at ' + i);
    fov.add(Math.round(pose.fov * 100));
    prev = pose.z;
  }
  expect([...fov]).toEqual([4200]);
  expect(samplePassage(keys, 2)).toEqual(samplePassage(keys, END));
});

test.each([1440 / 810, 1920 / 1080, 2560 / 1080])(
  'crossing is continuous and reversible at aspect %f',
  (aspect) => {
    const z = find('Aperture').getWorldPosition(new Vector3()).z;
    const path = Array.from({ length: 1401 }, (_, i) =>
      throughDoor(samplePassage(keys, i / 1000), aspect, z),
    );
    const crossing = path.indexOf(true);
    expect(crossing).toBeGreaterThan(1180);
    expect(crossing).toBeLessThanOrEqual(1300);
    expect(path.slice(crossing).every(Boolean)).toBe(true);
    expect(path.reverse().lastIndexOf(true)).toBe(1400 - crossing);
  },
);

test('season follows local calendar boundaries and the hemisphere', () => {
  const now = new Date('2026-02-28T15:00:00Z');
  expect(seasonFor(now, 35, 0)).toBe('winter');
  expect(seasonFor(now, 35, 32400)).toBe('spring');
  expect(seasonFor(now, -35, 32400)).toBe('autumn');
  expect(seasonFor(new Date('2026-06-01T00:00:00Z'), 35, 0)).toBe('summer');
});

test('night, snow, fog, storms and automatic weather remain independent', () => {
  const preview = (desc: string) => previewWeather(desc, null);
  const storm = preview('heavy thunderstorm');
  expect(previewWeather('auto', storm)).toBe(storm);
  expect(sceneClimate('spring', 'lunch', storm)).toMatchObject({
    strength: 1,
    palette: 'rain',
    thick: true,
  });
  expect(sceneClimate('autumn', 'night', storm)).toMatchObject({
    strength: 1,
    palette: 'night',
    snow: false,
  });
  expect(sceneClimate('winter', 'lunch', preview('snow'))).toMatchObject({
    snow: true,
    strength: 0,
  });
  expect(sceneClimate('winter', 'lunch', null).snow).toBe(false);
  expect(
    sceneClimate('summer', 'evening', preview('fog')).haze,
  ).toBeGreaterThan(0.6);
  expect(sceneClimate('spring', 'evening', preview('clear sky'))).toMatchObject(
    { palette: 'evening', thick: false },
  );
});

test('Blender cloud facets share a pivot, reveal threshold and speed for each silhouette', () => {
  const geometry = (find('Clouds') as Mesh).geometry;
  const { position, uv, color } = geometry.attributes;
  const crests = new Map<string, Map<number, number>>();
  const clouds = new Map<string, string>();
  const settings = new Set<string>();
  const levels = new Set<number>();
  for (let i = 0; i < position.count; i++) {
    const pivot = [uv.getX(i), uv.getY(i)].join(',');
    const rise = position.getY(i) - uv.getY(i);
    if (rise > 0) {
      if (!crests.has(pivot)) crests.set(pivot, new Map());
      crests.get(pivot)!.set(position.getX(i), rise);
    }
    const config = [color.getY(i), color.getZ(i)].join(',');
    clouds.set(pivot, config);
    settings.add(pivot + ':' + config);
    levels.add(position.getZ(i));
  }
  expect(clouds.size).toBe(19);
  expect(settings.size).toBe(clouds.size);
  expect(levels.size).toBe(3);
  // Compare the main lobes independently of size, shading and position.
  const profiles = [...crests.values()].map((curve) => {
    const peak = Math.max(...curve.values());
    return [...curve]
      .sort(([x], [y]) => x - y)
      .map(([, h]) => Math.round((10 * h) / peak))
      .filter((h) => h > 0)
      .join(',');
  });
  expect(new Set(profiles).size).toBe(19);
  expect(geometry.index!.count / 3).toBeLessThanOrEqual(456);
  const weather = previewWeather('clear sky', null)!;
  expect(sceneClimate('summer', 'lunch', weather).cover).toBe(0);
  expect(
    sceneClimate('summer', 'lunch', { ...weather, clouds: { all: 100 } }),
  ).toMatchObject({ cover: 1, thick: true });
});

test('flash preview works in dry weather, respects position and fades at the same rate across refresh rates', () => {
  const settings = { ...lightningDefaults, position: 30 };
  const flashes = [30, 120].map((fps) => {
    const state = lightningState();
    advanceLightning(state, settings, 0, 1 / fps, false);
    expect(state.flash).toBe(0);
    state.requested = true;
    advanceLightning(state, settings, 0, 1 / fps, false);
    expect(state.flash).toBeGreaterThan(0);
    expect(state.x).toBeCloseTo(0.3);
    for (let i = 0; i < fps / 2; i++)
      advanceLightning(state, settings, 0, 1 / fps, false);
    return state.flash;
  });
  expect(flashes[0]).toBeCloseTo(flashes[1], 6);
  expect(flashes[0]).toBeLessThan(0.05);
});

test('automatic, repeated and disabled lightning do not queue flashes while paused', () => {
  const state = lightningState();
  const settings = { ...lightningDefaults, interval: 3 };
  advanceLightning(state, settings, 1, 2.9, false);
  expect(state.flash).toBe(0);
  advanceLightning(state, settings, 1, 0.2, false);
  expect(state.flash).toBeGreaterThan(0);
  state.requested = true;
  advanceLightning(state, settings, 1, 1, true);
  expect(state.flash).toBe(0);
  expect(state.requested).toBe(false);
  advanceLightning(state, { ...settings, mode: 'test' }, 0, 2.1, false);
  expect(state.flash).toBeGreaterThan(0);
  advanceLightning(state, { ...settings, mode: 'off' }, 1, 0.1, false);
  expect(state.flash).toBe(0);
});

test('wind direction is shared by clouds and rain, and particle counts are capped', () => {
  const data = previewWeather('moderate rain', null)!;
  expect(crosswind({ ...data, wind: { speed: 7, deg: 90 } })).toBe(-7);
  expect(crosswind({ ...data, wind: { speed: 7, deg: 270 } })).toBe(7);
  expect(rainRate({ ...data, rain: undefined })).toBe(1);
  expect(rainRate({ ...data, rain: { '1h': 0 } })).toBe(0);
  expect(rainCount(rainRate(data), 1440, 810, false)).toBe(875);
  expect(rainCount(200, 2560, 1080, false)).toBe(3000);
  expect(rainCount(200, 1440, 810, true)).toBe(1200);
});

test('glass drops appear only with rain, grow in number and stay bounded', () => {
  expect(windowDropCount(0, false)).toBe(0);
  expect(windowDropCount(25, false)).toBeGreaterThan(0);
  expect(windowDropCount(875, false)).toBeGreaterThan(
    windowDropCount(25, false),
  );
  expect(windowDropCount(3000, false)).toBeGreaterThan(
    windowDropCount(875, false),
  );
  expect(windowDropCount(3000, false)).toBeLessThanOrEqual(4200);
  expect(windowDropCount(1200, true)).toBeLessThanOrEqual(650);
});

test('neighbouring drops coalesce across grid cells, grow and overcome adhesion', () => {
  const pane = glassField(240, 360, 2);
  const [large, small] = pane.drops;
  Object.assign(large, { x: 39, y: 100, radius: 7, pin: 7.5, hold: 5, age: 0 });
  Object.assign(small, { x: 47, y: 100, radius: 5 });
  pane.advance(1 / 60, 0, 0);
  expect(small.radius).toBe(0);
  expect(pane.erased).toHaveLength(1);
  expect(large.radius ** 3).toBeCloseTo(7 ** 3 + 5 ** 3, 6);
  expect(large.x).toBeCloseTo(39 + (8 * 125) / 468, 6);
  expect(large.vy).toBe(0);
  for (let i = 0; i < 22; i++) pane.advance(1 / 60, 0, 0);
  expect(large.y).toBeGreaterThan(100);
  expect(pane.trails.length).toBeGreaterThan(0);
});

test('a pinned drop accumulates and runs sooner with heavier rain', () => {
  const simulate = (wet: number, wind: number) => {
    const pane = glassField(600, 500, 1);
    const drop = pane.drops[0];
    Object.assign(drop, {
      x: 300,
      y: 100,
      age: 0,
      hold: 0,
      pin: 8,
      radius: 7.3,
    });
    for (let i = 0; i < 120; i++) pane.advance(1 / 60, wet, wind);
    return drop;
  };
  const light = simulate(0.15, 9);
  expect(light.radius).toBeGreaterThan(7.3);
  expect(light.y).toBe(100);
  const left = simulate(1.35, -9);
  const right = simulate(1.35, 9);
  expect(left.y).toBeGreaterThan(100);
  expect(left.y).toBeCloseTo(right.y);
  expect(left.x).toBeLessThan(right.x);
});

test('the film and residual beads disappear after a drop leaves the pane', () => {
  const pane = glassField(600, 500, 1);
  const drop = pane.drops[0];
  Object.assign(drop, {
    x: 300,
    y: 415,
    lastX: 300,
    lastY: 415,
    age: 0,
    hold: 0,
    pin: 8,
    radius: 16,
    residue: 4,
  });
  for (let i = 0; i < 60 && drop.radius; i++) pane.advance(1 / 60, 0, 0);
  expect(drop.radius).toBe(0);
  expect(pane.trails.some((t) => t.bead > 0)).toBe(true);
  drop.age = -8;
  for (let i = 0; i < 180; i++) pane.advance(1 / 60, 0, 0);
  expect(pane.trails).toHaveLength(0);
});

test('glass motion and collisions stay consistent at 30, 60 and 144 Hz', () => {
  const simulate = (fps: number) => {
    const pane = glassField(420, 280, 200);
    for (let i = 0; i < fps * 5; i++) pane.advance(1 / fps, 1, 4);
    return pane.drops.map(({ x, y, radius }) => [x, y, radius]);
  };
  const reference = simulate(60);
  expect(simulate(30)).toEqual(reference);
  expect(simulate(144)).toEqual(reference);
});

test('rain velocities are time based, with faster foreground drops and wraparound on the left', () => {
  const canvas = {
    clearRect() {},
    moveTo() {},
    lineTo() {},
    beginPath() {},
    stroke() {},
  } as unknown as CanvasRenderingContext2D;
  const input = {
    wind: -12,
    rate: 3,
    speed: 1,
    length: 1,
    thickness: 1,
    opacity: 0.3,
  };
  const simulate = (fps: number) => {
    const field = rainField(100, 1440, 810);
    expect(field.map((layer) => layer.drops.length)).toEqual([56, 33, 11]);
    for (const layer of field)
      Object.assign(layer.drops[0], { x: -119, y: 0, speed: 1, tilt: 0 });
    for (let i = 0; i < fps / 4; i++)
      drawRain(canvas, field, 1440, 810, input, i / fps, 1 / fps);
    expect(field[0].drops[0].x).toBeGreaterThan(0);
    return field.map((layer) => layer.drops[0].y);
  };
  const a = simulate(60),
    b = simulate(120);
  expect(a[2]).toBeGreaterThan(a[1]);
  expect(a[1]).toBeGreaterThan(a[0]);
  a.forEach((y, i) => expect(y).toBeCloseTo(b[i], 6));
});
