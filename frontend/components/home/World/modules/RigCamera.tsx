'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';

import { useGLTF } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  type Group,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  type PointLight,
  RedFormat,
  type Texture,
  TextureLoader,
} from 'three';

import type { useCreateStore } from '@/components/home/World/debug';
import { passageMaterials } from '@/components/home/World/passageMaterials';
import { useLightningControls } from '@/components/home/World/useLightningControls';
import { IS_DEV } from '@/constants/common';
import type { Climate } from '@/utils/world/climate';
import {
  advanceLightning,
  lightningDefaults,
  lightningState,
} from '@/utils/world/lightning';
import { END, samplePassage, throughDoor } from '@/utils/world/passage';

type Props = {
  climate: Climate;
  cloudSpeed: number;
  levaStore: ReturnType<typeof useCreateStore>;
  reduced: boolean;
  onInsideRoomChange: (inside: boolean) => void;
};

// The bake is already filtered and denser in the foreground. Upload one R8
// channel without a mip chain, once for all seasons and weather conditions.
class ShadeLoader extends TextureLoader {
  override load(...args: Parameters<TextureLoader['load']>) {
    const texture = super.load(...args);
    texture.format = RedFormat;
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }
}

const shadePath = '/models/gltf/Home_Passage_shade.png';
if (typeof window !== 'undefined') useLoader.preload(ShadeLoader, shadePath);

function prepare(
  source: Group,
  climate: Climate,
  reduced: boolean,
  shade: Texture,
) {
  const root = source.clone(true);
  const find = (name: string) => root.getObjectByName(name)!;
  const hinge = find('Hinge'),
    aperture = find('Aperture') as Mesh,
    sun = find('Sun');
  const { materials, shared, p, sky, room } = passageMaterials(
    sun.userData.palettes,
    find('DoorLight') as PointLight,
    climate,
    aperture,
    { mask: shade, projection: find('Terrain').userData.shadowProjection },
  );
  root.traverse((node) => {
    if (node instanceof Mesh)
      node.material = materials[node.material.name as keyof typeof materials];
  });
  const clouds = find('Clouds');
  clouds.visible = climate.cover > 0;
  clouds.frustumCulled = false;
  clouds.renderOrder = 1;
  const night = climate.palette === 'night';
  find('Stars').visible = night && !climate.thick;
  sun.visible = p.size > 0 && !(climate.thick && climate.cover >= 0.9);
  sun.position.x = p.east;
  sun.position.y = p.elevation;
  sun.scale.setScalar(p.size);
  const flakes = find('Flurry'),
    foliage = find('Foliage');
  flakes.renderOrder = foliage.renderOrder = 2;
  flakes.frustumCulled = foliage.frustumCulled = false;
  flakes.visible = !reduced && climate.snow;
  foliage.visible =
    !reduced &&
    !climate.thick &&
    (climate.season === 'spring' ||
      climate.season === 'autumn' ||
      (climate.season === 'summer' && night));
  return {
    root,
    hinge,
    aperture,
    sun,
    shared,
    sky,
    room,
    dispose() {
      Object.values(materials).forEach((m) => m.dispose());
      root.traverse((node) => {
        if (node instanceof InstancedMesh) node.dispose();
      });
    },
  };
}

export default function RigCamera({
  climate,
  cloudSpeed,
  levaStore,
  reduced,
  onInsideRoomChange,
}: Props) {
  const { scene: source } = useGLTF(
    '/models/gltf/Home_Passage.glb',
    false,
    false,
  );
  const shade = useLoader(ShadeLoader, shadePath);
  const stage = useMemo(
    () => prepare(source, climate, reduced, shade),
    [source, climate, reduced, shade],
  );
  const { gl, scene, camera, size, invalidate } = useThree();
  const progress = useRef({
    value: 0,
    target: 0,
    last: -1,
    inside: false,
    seconds: 0,
    drift: 0,
    lightning: lightningState(),
  });
  const lightning = useLightningControls(
    levaStore,
    () => {
      if (!document.hidden && !progress.current.inside) {
        progress.current.lightning.requested = true;
      }
    },
    () => {
      progress.current.lightning = lightningState();
    },
  );
  const currentStage = useRef(stage);
  useLayoutEffect(() => {
    currentStage.current = stage;
    return () => stage.dispose();
  }, [stage]);
  useLayoutEffect(() => {
    // The opening is hidden until the hinge moves. Prepare its gradient
    // with the other shaders instead of linking it during the first scroll.
    gl.compile(stage.aperture, camera, scene);
  }, [stage.aperture, gl, camera, scene]);
  useLayoutEffect(() => {
    const state = progress.current;
    function scroll() {
      const offset = window.scrollY / window.innerHeight;
      state.target = MathUtils.clamp(offset, 0, END);
      // Move the gradient out with the incoming Works section, even once
      // the camera has stopped rendering. Reverse scroll uses the same path.
      const shift = MathUtils.clamp((offset - END) / 0.86, 0, 1);
      gl.domElement.style.setProperty(
        '--room-y',
        -shift * window.innerHeight + 'px',
      );
      if (state.target !== state.value) invalidate();
    }
    function restore() {
      scroll();
      state.value = state.target;
      state.last = -1;
      invalidate();
    }
    // The WebGL canvas is composited independently in Chrome. Keep the sky
    // on its backing layer so palette switches always repaint the gradient.
    gl.domElement.parentElement?.style.setProperty(
      'background-image',
      stage.sky,
    );
    gl.domElement.setAttribute('data-passage', '');
    gl.domElement.style.setProperty('--room-image', stage.room.background);
    gl.domElement.style.setProperty('--room-bottom', stage.room.bottom);
    gl.domElement.parentElement?.style.removeProperty('--flash');
    restore();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pageshow', restore);
    };
  }, [invalidate, gl, stage, size.width, size.height]);

  useFrame(({ camera }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const stage = currentStage.current;
    const state = progress.current;
    stage.shared.pixelWidth.value = gl.domElement.width;
    if (state.last !== state.target) {
      const next =
        reduced || Math.abs(state.target - state.value) > 0.65
          ? state.target
          : MathUtils.damp(state.value, state.target, 21, delta);
      state.last = state.value =
        Math.abs(next - state.target) < 0.0001 ? state.target : next;
      const keys =
        stage.hinge.userData[
          size.width < size.height ? 'Portrait' : 'Landscape'
        ];
      const pose = samplePassage(keys, state.value);
      camera.position.set(1, pose.y, pose.z);
      camera.fov = pose.fov;
      camera.setViewOffset(
        size.width,
        size.height,
        0,
        -pose.shift * size.height,
        size.width,
        size.height,
      );
      const inside = throughDoor(pose, camera.aspect, stage.room.planeZ);
      stage.root.visible = !inside;
      gl.domElement.toggleAttribute('data-through', inside);
      if (inside !== state.inside) {
        state.inside = inside;
        onInsideRoomChange(inside);
      }
      if (!inside) {
        gl.domElement.parentElement?.style.setProperty(
          '--horizon',
          50 + 100 * pose.shift + '%',
        );
        stage.hinge.rotation.y = pose.angle;
        stage.aperture.visible = pose.angle < -0.008;
        stage.sun.lookAt(camera.position);
      }
      // Continue a damped reverse scroll until the forest comes back into
      // view, even if the wheel has stopped sending events in demand mode.
      if (inside && state.value !== state.target) invalidate();
    }
    const dt = Math.min(delta, 0.1);
    const stopped = state.inside || reduced;
    const storm = state.lightning;
    advanceLightning(
      storm,
      IS_DEV ? lightning : lightningDefaults,
      climate.strength,
      dt,
      stopped,
    );
    if (
      stage.shared.flash.value !== storm.flash ||
      stage.shared.flashX.value !== storm.x
    ) {
      stage.shared.flash.value = storm.flash;
      stage.shared.flashX.value = storm.x;
      const style = gl.domElement.parentElement?.style;
      style?.setProperty('--flash', String(storm.flash));
      style?.setProperty('--flash-x', storm.x * 100 + '%');
    }
    if (stopped) return;
    state.seconds += dt;
    stage.shared.seconds.value = state.seconds;
    // Integrate wind instead of multiplying the elapsed time by a new
    // velocity. Changing a slider must not jump the cloud positions.
    state.drift += dt * climate.wind * cloudSpeed * 1.65;
    stage.shared.drift.value = state.drift;
  });
  return <primitive object={stage.root} dispose={null} />;
}
