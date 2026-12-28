import { readFileSync } from 'node:fs';
import {
  Box3,
  BoxGeometry,
  Euler,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from 'three';
import { expect, test } from 'vitest';

import {
  animateCamera,
  atPageEnd,
  journeyProgress,
  startOrbit,
} from '@/animations/workWorld';
import {
  frameFov,
  framePose,
  modelCorners,
  orientation,
  scrollPath,
} from '@/utils/world/work/framing';
import {
  generateControlsCameraConfigs,
  getSectionsCameraParams,
} from '@/utils/world/work/getCameraParams';

// Read authored transforms without requiring WebGL or decoding Draco geometry.
const bytes = readFileSync('public/test/models/rc_plane.glb');
const { nodes, meshes, accessors } = JSON.parse(
  bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
);
const objects: Object3D[] = nodes.map(
  (n: {
    name: string;
    camera?: number;
    mesh?: number;
    scale?: number[];
    translation?: number[];
    rotation?: number[];
  }) => {
    let o = n.camera === undefined ? new Object3D() : new PerspectiveCamera();
    if (n.mesh !== undefined) {
      const { min, max } =
        accessors[meshes[n.mesh].primitives[0].attributes.POSITION];
      const size = new Vector3()
          .fromArray(max)
          .sub(new Vector3().fromArray(min)),
        c = new Vector3().fromArray(min).addScaledVector(size, 0.5);
      o = new Mesh(
        new BoxGeometry(size.x, size.y, size.z).translate(c.x, c.y, c.z),
      );
      if (n.scale) o.scale.fromArray(n.scale);
    }
    o.name = n.name;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    return o;
  },
);
const points = modelCorners(objects);
const target = new Box3().setFromPoints(points).getCenter(new Vector3());
const radius = 1.05;

test('one authored angle per stop, independent of camera position and viewport', () => {
  const cameras = objects.filter((o) => o instanceof PerspectiveCamera);
  expect(cameras.map((o) => o.name).sort()).toEqual([
    'Cam_Controls_0_NavigationLight',
    'Cam_Controls_1_Aileron',
    'Cam_Controls_2_LandingGear',
    'Cam_Controls_3_HorizontalStabilizer',
    'Cam_Controls_4_VerticalStabilizer',
    'Cam_Introduction',
    'Cam_Portal',
  ]);
  const moved = cameras.map((cam) => {
    const other = cam.clone();
    other.position.set(99, 99, 99);
    return other;
  });
  expect(getSectionsCameraParams(moved)).toEqual(
    getSectionsCameraParams(objects),
  );
  expect(generateControlsCameraConfigs(moved, [])).toEqual(
    generateControlsCameraConfigs(objects, []),
  );
  expect(
    objects.some(
      (o) => o.name.startsWith('Cam_') && !(o instanceof PerspectiveCamera),
    ),
  ).toBe(false);
});

function fullFrame(width: number, height: number) {
  return {
    width,
    height,
    points,
    fov: frameFov(width, height),
    rect: { left: 0, top: 0, width, height },
  };
}

test.each([400, 768, 1024, 1440, 1600, 1920])('camera paths at %i px', (w) => {
  const h = w < 1024 ? 858 : 900;
  const fov = frameFov(w, h);
  const camera = new PerspectiveCamera(fov, w / h, 0.1, 200);
  const intro = framePose(
    getSectionsCameraParams(objects).introduction,
    fullFrame(w, h),
  );
  camera.position.copy(intro.position);
  camera.rotation.set(intro.rotation.x, intro.rotation.y, intro.rotation.z);
  const direction = camera.getWorldDirection(target.clone());
  const beforeStart = camera.position.clone();
  const projection = camera.projectionMatrix.clone();
  camera.lookAt(startOrbit(camera, target));
  expect(
    camera.getWorldDirection(target.clone()).distanceTo(direction),
  ).toBeLessThan(1e-5);
  expect(camera.position.equals(beforeStart)).toBe(true);
  expect(camera.projectionMatrix.equals(projection)).toBe(true);
  const configs = generateControlsCameraConfigs(objects, []).configs.map((c) =>
    framePose(c, fullFrame(w, h)),
  );
  expect(configs).toHaveLength(5);
  for (const a of configs)
    for (const b of [...configs, intro]) {
      if (a === b) continue;
      camera.position.copy(a.position);
      camera.rotation.set(a.rotation.x, a.rotation.y, a.rotation.z);
      const timeline = animateCamera(camera, b, target, radius, 2);
      let peak = 0;
      for (let i = 0; i <= 100; i++) {
        timeline.progress(i / 100);
        camera.updateMatrixWorld();
        const point = target.clone().project(camera);
        peak = Math.max(
          peak,
          Math.abs(point.x),
          Math.abs(point.y),
          Math.abs(point.z),
        );
      }
      timeline.kill();
      expect(peak).toBeLessThan(1);
      expect(camera.position.distanceTo(b.position)).toBeLessThan(1e-5);
      const { x, y, z } = b.rotation;
      expect(
        camera.quaternion.angleTo(
          new Quaternion().setFromEuler(new Euler(x, y, z)),
        ),
      ).toBeLessThan(1e-5);
      if (b === intro)
        expect(camera.position.distanceTo(target) + radius).toBeLessThan(11);
    }
});

test.each([390, 1280])(
  'Start keeps the current distance mid-scroll at %i px',
  (width) => {
    const height = width < 768 ? 844 : 720;
    const camera = new PerspectiveCamera(
      frameFov(width, height),
      width / height,
      0.1,
      200,
    );
    const sections = getSectionsCameraParams(objects);
    const introduction = framePose(
        sections.introduction,
        fullFrame(width, height),
      ),
      controls = framePose(sections.controls, fullFrame(width, height));
    camera.position.copy(introduction.position).lerp(controls.position, 0.65);
    camera.lookAt(target);
    const position = camera.position.clone();
    camera.lookAt(startOrbit(camera, target));
    camera.updateMatrixWorld();
    expect(camera.position.equals(position)).toBe(true);
    expect(target.clone().project(camera).x).toBeCloseTo(0);
  },
);

test.each([
  [320, 568],
  [568, 320],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1536, 864],
  [1920, 1080],
])('framing at %i x %i', (width, height) => {
  expect(points.length).toBeGreaterThan(0);
  expect(points.every((p) => p.length() < 3)).toBe(true);
  const fov = frameFov(width, height);
  const camera = new PerspectiveCamera(fov, width / height, 0.1, 200);
  const sections = getSectionsCameraParams(objects);
  const { configs } = generateControlsCameraConfigs(objects, []);
  const frame = {
    width,
    height,
    fov,
    points,
    rect: {
      left: 0.04 * width,
      top: 0.28 * height,
      width: 0.54 * width,
      height: 0.62 * height,
    },
  };
  const intro = framePose(sections.introduction, {
    ...frame,
    rect: {
      left: width * 0.1,
      top: height * 0.26,
      width: width * 0.8,
      height: height * 0.52,
    },
  });
  const check = () => {
    camera.updateMatrixWorld();
    const r = camera.userData.frameRect;
    for (const p of points) {
      const v = p.clone().project(camera),
        x = ((1 + v.x) * width) / 2,
        y = ((1 - v.y) * height) / 2;
      if (
        !(
          x >= r.left &&
          x <= r.left + r.width &&
          y >= r.top &&
          y <= r.top + r.height &&
          Math.abs(v.z) < 1
        )
      )
        throw Error('Outside frame: ' + [x, y, v.z]);
    }
    expect(camera.view).toBeNull();
  };
  const portal = framePose(sections.portal, {
    ...frame,
    rect: { ...frame.rect, left: width * 0.42 },
  });
  const first = scrollPath(portal, intro);
  for (let i = 0; i <= 100; i++) {
    first(camera, i / 100);
    check();
  }
  const q = camera.quaternion.clone(),
    start = camera.position.clone();
  camera.lookAt(startOrbit(camera, target));
  expect(camera.position.equals(start)).toBe(true);
  expect(
    camera
      .getWorldDirection(new Vector3())
      .distanceTo(new Vector3(0, 0, -1).applyQuaternion(q)),
  ).toBeLessThan(1e-5);
  const controls = framePose(sections.controls, frame);
  const second = scrollPath(intro, controls);
  for (let i = 0; i <= 100; i++) {
    second(camera, i / 100);
    check();
  }
  for (const config of configs) {
    const pose = framePose(config, frame);
    const path = scrollPath(intro, pose);
    for (let i = 0; i <= 100; i++) {
      path(camera, i / 100);
      check();
    }
    second(camera, 1);
    const timeline = animateCamera(
      camera,
      {
        ...pose,
        frame: {
          ...frame,
          get points(): Vector3[] {
            throw Error('Unexpected geometry scan during transition');
          },
        },
      },
      target,
      radius,
      2,
    );
    for (let i = 0; i <= 20; i++) {
      timeline.progress(i / 20);
      if (i === 0 || i === 20) check();
      else expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
    }
    timeline.kill();
    expect(camera.quaternion.angleTo(orientation(config))).toBeLessThan(1e-5);
  }
});

test('scroll maps the entire page to one continuous journey', () => {
  expect(journeyProgress(0, 0, 720, 1500)).toBe(0);
  expect(journeyProgress(700, 0, 720, 1500)).toBe(1);
  expect(journeyProgress(720, 0, 720, 1500)).toBe(1);
  expect(journeyProgress(1440, 0, 720, 1500)).toBeLessThan(2);
  expect(journeyProgress(1500, 0, 720, 1500)).toBe(2);
  expect(journeyProgress(1900, 0, 720, 1500)).toBe(2);
});

test('Controls unlock only at the full footer and lock again on scroll or resize', () => {
  expect(atPageEnd(1440, 1519)).toBe(false);
  expect(atPageEnd(1517, 1519)).toBe(false);
  expect(atPageEnd(1518.75, 1519)).toBe(true);
  expect(atPageEnd(1519, 1519)).toBe(true);
  expect(atPageEnd(1500, 1519)).toBe(false);
  expect(atPageEnd(1519, 1782)).toBe(false);
  expect(atPageEnd(0, 0)).toBe(false);
});
