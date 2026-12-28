import { Euler, PerspectiveCamera, Quaternion, Vector3 } from 'three';

import type { WorkControl } from '@/types/api';
import type {
  ControlCameraConfig,
  GenerateControlsResult,
  ModelChildren,
  WorkWorldSectionsCameraParams,
} from '@/types/world';

// A camera is an orientation reference only. The HTML frame supplies the position.
function pose(cam: PerspectiveCamera) {
  return {
    position: new Vector3(),
    rotation: new Euler().setFromQuaternion(
      cam.getWorldQuaternion(new Quaternion()),
    ),
  };
}

export function controlCameras(objects: ModelChildren): ControlCameraConfig[] {
  const controls = new Map<number, ControlCameraConfig>();
  for (const cam of objects) {
    if (!(cam instanceof PerspectiveCamera)) continue;
    const match = /^Cam_Controls_(\d+)_(.+)$/.exec(cam.name);
    if (!match) continue;
    const index = Number(match[1]);
    if (controls.has(index)) throw Error('Duplicate Controls camera index');
    controls.set(index, { name: match[2], ...pose(cam) });
  }
  return [...controls.entries()].sort(([a], [b]) => a - b).map(([, c]) => c);
}

export function getSectionsCameraParams(
  objects: ModelChildren,
  controls = controlCameras(objects),
): WorkWorldSectionsCameraParams {
  function find(name: string) {
    const cam = objects.find((o) => o.name === name);
    if (!(cam instanceof PerspectiveCamera))
      throw Error('Missing camera ' + name);
    return pose(cam);
  }
  const introduction = find('Cam_Introduction');
  return {
    portal: find('Cam_Portal'),
    introduction,
    controls: controls[0] ?? introduction,
  };
}

export function generateControlsCameraConfigs(
  objects: ModelChildren,
  items: WorkControl[],
): GenerateControlsResult {
  const configs = controlCameras(objects);
  return {
    configs,
    sortedControls: configs.flatMap(
      (c) => items.find((i) => i.animation_name === c.name) ?? [],
    ),
  };
}
