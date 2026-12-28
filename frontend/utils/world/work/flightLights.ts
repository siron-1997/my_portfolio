import {
  AdditiveBlending,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';

type Pattern = {
  fps: number;
  frames: number;
  tracks: { Beacon: number[]; Strobe: number[] };
};
type Lamp = {
  lens: string;
  group: 'Navigation' | 'Beacon' | 'Strobe' | 'Landing';
  emission: number;
  intensity: number;
  bearing?: number;
};

// Signed degrees about +Z (the nose). A viewer at +X sees the pilot's left.
export function visibleFrom(bearing: number | undefined, azimuth: number) {
  if (bearing === undefined) return true;
  const delta = Math.abs(((azimuth - bearing + 540) % 360) - 180);
  return delta <= (bearing === 180 ? 70 : 55) + 1e-4;
}

// A shared, depth-tested halo keeps small LEDs legible without a fullscreen bloom pass.
function radialTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / size - 0.5;
    const y = (Math.floor(i / size) + 0.5) / size - 0.5;
    const r2 = x * x + y * y;
    const falloff = Math.exp(-220 * r2) + 0.36 * Math.exp(-32 * r2);
    pixels.set([255, 255, 255, Math.min(255, 255 * falloff)], i * 4);
  }
  const texture = new DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function bindFlightLights(scene: Object3D) {
  const pattern = scene.userData.flightLights as Pattern | undefined;
  if (!pattern) return;
  const { fps, frames, tracks } = pattern;
  const texture = radialTexture();
  const lamps = scene.children.flatMap((light) => {
    const info = light.userData.flightLamp as Lamp | undefined;
    if (!info || !(light instanceof PointLight || light instanceof SpotLight))
      return [];
    const lens = scene.getObjectByName(info.lens);
    if (
      !(lens instanceof Mesh) ||
      !(lens.material instanceof MeshStandardMaterial)
    )
      return [];
    const material = lens.material;
    const prevIntensity = light.intensity,
      prevEmission = material.emissiveIntensity;
    const halo = new Sprite(
      new SpriteMaterial({
        map: texture,
        color: light.color,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    const diameter = {
      Navigation: 0.045,
      Beacon: 0.074,
      Strobe: 0.115,
      Landing: 0.06,
    }[info.group];
    halo.scale.set(diameter, diameter, 1);
    halo.name = 'Glow_' + light.name;
    halo.raycast = () => {};
    light.add(halo);
    return [
      { light, info, material, halo, diameter, prevIntensity, prevEmission },
    ];
  });
  const direction = new Vector3();
  let start: number | undefined;
  let previous = -1;
  return {
    update(
      camera: Object3D,
      time: number,
      selected: string | undefined,
      reduced: boolean,
      height: number,
    ) {
      const flashing = selected === 'NavigationLight' && !reduced;
      if (!flashing) start = undefined;
      else if (start === undefined) start = time;
      const tick =
        start === undefined ? -1 : Math.floor((time - start) * fps + 1e-6);
      const frame = tick % frames;
      let strobe = flashing ? tracks.Strobe[frame] : 1;
      // Catch a skipped 33 ms pulse on slower devices, without shifting the next one.
      if (
        previous >= 0 &&
        tick - previous > 1 &&
        tick - previous <= 3 &&
        !tracks.Beacon[frame]
      ) {
        for (let i = previous + 1; i < tick; i++)
          strobe = Math.max(strobe, tracks.Strobe[i % frames]);
      }
      previous = tick;
      camera.getWorldDirection(direction).negate();
      const azimuth = (Math.atan2(direction.x, direction.z) * 180) / Math.PI;
      // At small projected sizes grow only the halo. The physical lens stays 5 mm.
      const scale =
        camera instanceof PerspectiveCamera && height > 0
          ? Math.max(
              1,
              (2 *
                camera.position.length() *
                Math.tan((camera.fov * Math.PI) / 360) *
                400) /
                height,
            )
          : 1;
      for (const { light, info, material, halo, diameter } of lamps) {
        let level = 0;
        switch (info.group) {
          case 'Navigation':
            level = Number(visibleFrom(info.bearing, azimuth));
            break;
          case 'Beacon':
            level = flashing ? tracks.Beacon[frame] : 1;
            break;
          case 'Strobe':
            level = strobe;
            break;
          case 'Landing':
            level = Number(selected === 'LandingGear');
            break;
        }
        light.intensity = level * info.intensity;
        material.emissiveIntensity = level * info.emission;
        halo.visible = level > 0;
        halo.material.opacity = level;
        halo.scale.set(diameter * scale, diameter * scale, 1);
      }
    },
    dispose() {
      for (const {
        light,
        material,
        halo,
        prevIntensity,
        prevEmission,
      } of lamps) {
        light.intensity = prevIntensity;
        material.emissiveIntensity = prevEmission;
        light.remove(halo);
        halo.material.dispose();
      }
      texture.dispose();
    },
  };
}
