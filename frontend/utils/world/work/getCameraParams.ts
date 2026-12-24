import { PerspectiveCamera } from 'three';

import {
  DEFAULT_SECTION_CAMERA_PARAMS,
  WORK_WORLD_SECTION_CAMERA_BREAKPOINTS,
  WORK_WORLD_SECTION_MAP,
} from '@/constants/workThreeD';
import type { WorkControl } from '@/types/api';
import type {
  ControlCameraConfig,
  GenerateControlsResult,
  ModelChildren,
  WorkWorldSectionKey,
  WorkWorldSectionsCameraParams,
} from '@/types/world';

function cameras(objects: ModelChildren, width: number) {
  const bp = WORK_WORLD_SECTION_CAMERA_BREAKPOINTS.find(
    (b) => width >= b.min && width < b.max,
  );
  return objects.filter(
    (o): o is PerspectiveCamera =>
      o instanceof PerspectiveCamera && !!bp && bp.prefix.test(o.name),
  );
}

export function getSectionsCameraParams(
  objects: ModelChildren,
  width: number,
): WorkWorldSectionsCameraParams {
  const params = structuredClone(DEFAULT_SECTION_CAMERA_PARAMS);
  for (const cam of cameras(objects, width)) {
    const [, , , section, index] = cam.name.split('_');
    const key = WORK_WORLD_SECTION_MAP[section as WorkWorldSectionKey];
    if (key && index === '0')
      params[key] = {
        position: cam.position.clone(),
        rotation: cam.rotation.clone(),
      };
  }
  return params;
}

export function generateControlsCameraConfigs(
  objects: ModelChildren,
  width: number,
  items: WorkControl[],
): GenerateControlsResult {
  const configs: ControlCameraConfig[] = [];
  for (const cam of cameras(objects, width)) {
    const match = cam.name.match(/_Sec3_(\d+)_(.+)$/);
    if (match)
      configs[Number(match[1])] = {
        name: match[2],
        position: cam.position.clone(),
        rotation: cam.rotation.clone(),
      };
  }
  const sorted = configs.filter(Boolean);
  return {
    configs: sorted,
    sortedControls: sorted.flatMap(
      (c) => items.find((i) => i.animation_name === c.name) ?? [],
    ),
  };
}
