import {
  Box3,
  CatmullRomCurve3,
  Euler,
  Mesh,
  type Object3D,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
} from 'three';

import { WORK_WORLD_FLOOR_PLANE_REGEX } from '@/constants/workThreeD';
import type {
  CameraParams,
  WorkWorldSectionsCameraParams,
} from '@/types/world';

export type Rect = { left: number; top: number; width: number; height: number };
export type Frames = Record<keyof WorkWorldSectionsCameraParams, Rect>;
export type CameraFrame = {
  rect: Rect;
  points: Vector3[];
  width: number;
  height: number;
  fov: number;
  debug?: HTMLElement | null;
};

// Split the aircraft into small boxes once at load time. A single box around
// the swept wings has large empty corners, especially in oblique views.
export function modelCorners(objects: Object3D[]) {
  const bounds = new Box3(),
    meshes: Mesh[] = [];
  for (const root of objects) {
    root.updateWorldMatrix(true, true);
    root.traverseVisible((obj) => {
      if (!(obj instanceof Mesh) || WORK_WORLD_FLOOR_PLANE_REGEX.test(obj.name))
        return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      const box = obj.geometry.boundingBox;
      if (!box || box.isEmpty()) return;
      bounds.union(box.clone().applyMatrix4(obj.matrixWorld));
      meshes.push(obj);
    });
  }
  const size = bounds.getSize(new Vector3());
  const cell = Math.max(size.x, size.y, size.z) / 12;
  if (!cell) return [];
  const boxes = new Map<number, Box3>(),
    p = new Vector3();
  for (const mesh of meshes) {
    const vertices = mesh.geometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      const key =
        Math.floor((p.x - bounds.min.x) / cell) +
        16 * Math.floor((p.y - bounds.min.y) / cell) +
        256 * Math.floor((p.z - bounds.min.z) / cell);
      let box = boxes.get(key);
      if (!box) {
        box = new Box3();
        boxes.set(key, box);
      }
      box.expandByPoint(p);
    }
  }
  const points: Vector3[] = [];
  for (const box of boxes.values()) {
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z])
          points.push(new Vector3(x, y, z));
  }
  return points;
}

// Keep a constant field of view along the short edge, across portrait and landscape.
export function frameFov(width: number, height: number) {
  const aspect = width > 0 && height > 0 ? width / height : 1;
  const half = (26.9915 * Math.PI) / 360;
  return Math.min(
    65,
    (360 / Math.PI) * Math.atan(Math.tan(half) / Math.min(1, aspect)),
  );
}

export function orientation({ rotation: r }: CameraParams) {
  return new Quaternion().setFromEuler(new Euler(r.x, r.y, r.z));
}

// Solve the four frustum half-spaces in camera axes. At camera depth D,
// left <= (x-X)/(D-z) <= right bounds X; Y follows the same rule.
export function fitPosition(
  { width, height, fov, points, rect }: CameraFrame,
  rotation: Quaternion,
) {
  const focal = height / (2 * Math.tan((fov * Math.PI) / 360));
  const pad = Math.min(rect.width, rect.height) * 0.035;
  const left = (rect.left + pad - width / 2) / focal;
  const right = (rect.left + rect.width - pad - width / 2) / focal;
  const top = (height / 2 - rect.top - pad) / focal;
  const bottom = (height / 2 - rect.top - rect.height + pad) / focal;
  const inverse = rotation.clone().invert(),
    p = new Vector3();
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity,
    near = -Infinity;
  for (const point of points) {
    const { x, y, z } = p.copy(point).applyQuaternion(inverse);
    minX = Math.min(minX, x + left * z);
    maxX = Math.max(maxX, x + right * z);
    minY = Math.min(minY, y + bottom * z);
    maxY = Math.max(maxY, y + top * z);
    near = Math.max(near, z + 0.11);
  }
  const depth = Math.max(
    near,
    (maxX - minX) / (right - left),
    (maxY - minY) / (top - bottom),
  );
  return new Vector3(
    (minX + maxX - (left + right) * depth) / 2,
    (minY + maxY - (top + bottom) * depth) / 2,
    depth,
  ).applyQuaternion(rotation);
}

export function framePose<T extends CameraParams>(
  pose: T,
  frame: CameraFrame,
): T {
  return { ...pose, frame, position: fitPosition(frame, orientation(pose)) };
}

export function showFrame(
  camera: PerspectiveCamera,
  frame: CameraFrame,
  rect: Rect = frame.rect,
) {
  const { debug } = frame;
  camera.userData.frameRect = rect;
  if (debug)
    Object.assign(debug.style, {
      left: rect.left + 'px',
      top: rect.top + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px',
    });
}

// Build a smooth scroll path once per layout. A swept wing can be widest
// between two authored angles. Sampling here avoids a fit pass on every tick.
export function scrollPath(from: CameraParams, to: CameraParams) {
  const a = orientation(from),
    b = orientation(to);
  const first = from.frame,
    last = to.frame;
  const positions = [new Vector3().copy(from.position)];
  if (first && last) {
    const steps = 24;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rect = mixRect(first.rect, last.rect, t);
      positions.push(fitPosition({ ...last, rect }, a.clone().slerp(b, t)));
    }
  }
  positions.push(new Vector3().copy(to.position));
  const curve = new CatmullRomCurve3(positions, false, 'catmullrom');
  return (camera: PerspectiveCamera, t: number) => {
    camera.quaternion.slerpQuaternions(a, b, t);
    curve.getPoint(t, camera.position);
    if (first && last)
      showFrame(camera, last, mixRect(first.rect, last.rect, t));
  };
}

export function mixRect(a: Rect, b: Rect, t: number): Rect {
  const mix = (key: keyof Rect) => a[key] + (b[key] - a[key]) * t;
  return {
    left: mix('left'),
    top: mix('top'),
    width: mix('width'),
    height: mix('height'),
  };
}
