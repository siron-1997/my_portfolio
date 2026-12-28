import { readFileSync } from 'node:fs';
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  SpotLight,
} from 'three';
import { expect, test } from 'vitest';

import { bindFlightLights, visibleFrom } from '@/utils/world/work/flightLights';

const bytes = readFileSync('public/test/models/rc_plane.glb');
const length = bytes.readUInt32LE(12);
const file = JSON.parse(bytes.toString('utf8', 20, 20 + length));
const pattern = file.scenes[0].extras.flightLights;

function loadRig() {
  const scene = new Group();
  scene.userData = file.scenes[0].extras;
  const lamps = new Map<string, PointLight | SpotLight>();
  for (const node of file.nodes) {
    const info = node.extras?.flightLamp;
    if (!info) continue;
    const definition =
      file.extensions.KHR_lights_punctual.lights[
        node.extensions.KHR_lights_punctual.light
      ];
    const light =
      definition.type === 'spot' ? new SpotLight() : new PointLight();
    light.name = node.name;
    light.userData = node.extras;
    light.position.fromArray(node.translation);
    light.color.fromArray(definition.color);
    const lens = new Mesh(undefined, new MeshStandardMaterial());
    lens.name = info.lens;
    scene.add(light, lens);
    lamps.set(node.name, light);
  }
  expect(lamps.size).toBe(8);
  const controller = bindFlightLights(scene)!;
  const camera = new PerspectiveCamera();
  const level = (name: string) => {
    const light = lamps.get('Lit_' + name)!;
    return light.intensity / light.userData.flightLamp.intensity;
  };
  const play = (frame: number, selected?: string, reduced = false) =>
    controller.update(camera, frame / 30, selected, reduced, 844);
  return { scene, camera, play, level, controller, lamps };
}

test('flight lamps follow the Blender keys through two wraps and release their sprites', () => {
  const { scene, play, level, controller, lamps } = loadRig();
  expect(pattern.frames).toBe(90);
  expect(pattern.fps).toBe(30);
  for (let f = 0; f <= 180; f++) {
    play(f, 'NavigationLight');
    expect(level('NavLeft')).toBe(1);
    expect(level('NavRight')).toBe(1);
    expect(level('Tail')).toBe(0);
    const phase = f % 45;
    const beacon =
      phase === 5 || phase === 9 ? 0.5 : Number(phase >= 6 && phase <= 8);
    expect(level('Beacon')).toBe(beacon);
    expect(
      (scene.getObjectByName('SM_Beacon') as Mesh<never, MeshStandardMaterial>)
        .material.emissiveIntensity,
    ).toBe(beacon * lamps.get('Lit_Beacon')!.userData.flightLamp.emission);
    expect(level('StrobeLeft')).toBe(Number(f % 30 === 0));
    expect(level('StrobeRight')).toBe(level('StrobeLeft'));
  }
  controller.dispose();
  for (const lamp of lamps.values()) expect(lamp.children).toHaveLength(0);
});

test('pilot left is +X and red, pilot right is -X and green; only the white tail shows aft', () => {
  const { lamps, camera, play, level, controller } = loadRig();
  const left = lamps.get('Lit_NavLeft')!,
    right = lamps.get('Lit_NavRight')!;
  expect(left.position.x).toBeGreaterThan(0);
  expect(left.color.getHexString()).toBe('ff0000');
  expect(right.position.x).toBeLessThan(0);
  expect(right.color.getHexString()).toBe('00ff88');
  expect(visibleFrom(55, 110)).toBe(true);
  expect(visibleFrom(55, 110.1)).toBe(false);
  expect(visibleFrom(-55, -110)).toBe(true);
  expect(visibleFrom(-55, -110.1)).toBe(false);
  camera.rotation.y = Math.PI;
  play(0);
  expect([level('NavLeft'), level('NavRight'), level('Tail')]).toEqual([
    0, 0, 1,
  ]);
  controller.dispose();
});

test.each([
  undefined,
  'Aileron',
  'LandingGear',
  'HorizontalStabilizer',
  'VerticalStabilizer',
])('beacon and strobes stay lit outside the light demo (%s)', (selected) => {
  const { play, level, controller } = loadRig();
  play(0, 'NavigationLight');
  play(2, 'NavigationLight');
  expect(level('StrobeLeft')).toBe(0);
  for (let frame = 3; frame < 94; frame++) {
    play(frame, selected);
    expect(level('Beacon')).toBe(1);
    expect(level('StrobeLeft')).toBe(1);
    expect(level('StrobeRight')).toBe(1);
    expect(level('LandingRight')).toBe(Number(selected === 'LandingGear'));
  }
  play(94, 'NavigationLight');
  expect(level('Beacon')).toBe(0);
  expect(level('StrobeLeft')).toBe(1);
  play(95, 'NavigationLight');
  expect(level('StrobeLeft')).toBe(0);
  controller.dispose();
});

test('slower refresh catches short pulses and reduced motion keeps lamps steady', () => {
  const { play, level, controller } = loadRig();
  play(1, 'NavigationLight');
  play(30, 'NavigationLight');
  play(32, 'NavigationLight');
  expect(level('StrobeLeft')).toBe(1);
  expect(level('LandingRight')).toBe(0);
  play(33, 'NavigationLight');
  expect(level('StrobeLeft')).toBe(0);
  play(51, 'NavigationLight', true);
  expect(level('Beacon')).toBe(1);
  play(62, 'NavigationLight', true);
  expect(level('StrobeLeft')).toBe(1);
  expect(level('NavLeft')).toBe(1);
  controller.dispose();
});

test('standalone GLB pointer channels match the Web samples and end at three seconds', () => {
  const clip = file.animations.find(
    (a: { name: string }) => a.name === 'FlightLights',
  );
  expect(clip.channels).toHaveLength(6);
  const samples = (index: number) => {
    const a = file.accessors[index];
    const start = 28 + length + file.bufferViews[a.bufferView].byteOffset;
    return Array.from({ length: a.count }, (_, i) =>
      bytes.readFloatLE(start + 4 * i),
    );
  };
  for (const channel of clip.channels) {
    const sampler = clip.samplers[channel.sampler];
    expect(sampler.interpolation).toBe('STEP');
    const times = samples(sampler.input);
    expect(times[90]).toBe(3);
    const values = samples(sampler.output);
    const peak = Math.max(...values);
    const key = values[0] ? 'Strobe' : 'Beacon';
    for (let i = 0; i <= 90; i++)
      expect(values[i] / peak).toBeCloseTo(pattern.tracks[key][i % 90], 6);
  }
});
