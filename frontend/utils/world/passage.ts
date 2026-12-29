import { MathUtils } from 'three';
export const END = 1.4;

// Blender samples every 1/100 of the viewport. The camera is level at all
// times. Optical shift moves the framing without changing its orientation.
export function samplePassage(keys: number[], scroll: number) {
  const frame = MathUtils.clamp(scroll, 0, END) * 100;
  const first = Math.min(Math.floor(frame), keys.length / 5 - 2);
  const sample = (offset: number) => {
    const i = 5 * first + offset;
    return MathUtils.lerp(keys[i], keys[i + 5], frame - first);
  };
  return {
    y: sample(0),
    z: sample(1),
    shift: sample(2),
    fov: sample(3),
    angle: sample(4),
  };
}

export function throughDoor(
  pose: ReturnType<typeof samplePassage>,
  aspect: number,
  planeZ: number,
) {
  if (pose.angle >= -Math.PI / 2) return false;
  const d = pose.z - planeZ;
  const half = d * Math.tan(MathUtils.degToRad(pose.fov / 2));
  return (
    d <= 0.1 ||
    (half * aspect < 1.44 && half * (1 + 2 * Math.abs(pose.shift)) < 3.35)
  );
}
