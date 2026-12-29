import {
  Box3,
  Color,
  DoubleSide,
  LinearSRGBColorSpace,
  MathUtils,
  type Mesh,
  type PointLight,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';

// Blender's aperture is parallel to XY and its UV origin is at the top left.
// Project the existing point light onto it, without adding a second emitter.
export function doorway(aperture: Mesh, lamp: PointLight, exposure: number) {
  aperture.updateWorldMatrix(true, false);
  const bounds = new Box3().setFromObject(aperture);
  const size = bounds.getSize(new Vector3());
  const light = lamp.getWorldPosition(new Vector3());
  const centre = new Vector2(
    (light.x - bounds.min.x) / size.x,
    (bounds.max.y - light.y) / size.y,
  );
  const depth = light.z - bounds.max.z;
  const radius = Math.max(depth, 0.01) / size.y;
  const strength =
    depth > 0
      ? Math.min(0.65, (exposure * lamp.intensity) / (150 * depth ** 2))
      : 0;
  const tint = lamp.color.clone().convertLinearToSRGB();
  const { topColor, bottomColor } = aperture.userData;
  const surface = (hex: string) =>
    new Color().setHex(parseInt(hex, 16), LinearSRGBColorSpace);

  // The far plane uses world distances. Blend into screen coordinates
  // before even the narrowest portrait camera crosses the threshold.
  const material = new ShaderMaterial({
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      high: { value: surface(topColor) },
      low: { value: surface(bottomColor) },
      tint: { value: tint },
      centre: { value: centre },
      aspect: { value: size.x / size.y },
      radius: { value: radius },
      strength: { value: strength },
    },
    vertexShader: `
      uniform vec2 centre;
      uniform float aspect, radius;
      varying float down;
      varying vec2 offset;
      void main(){
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec2 screen=.5+vec2(.5,-.5)*clip.xy/clip.w;
        float farMix=smoothstep(8.,14.,clip.w);
        down=mix(screen.y,uv.y,farMix);
        offset=mix(screen-centre,(uv-centre)*vec2(aspect,1.),farMix)/radius;
        gl_Position=clip;
      }`,
    fragmentShader: `
      varying float down;
      varying vec2 offset;
      uniform vec3 low, high, tint;
      uniform float strength;
      void main(){
        vec3 base=mix(high,low,clamp(down,0.,1.));
        float r=length(offset);
        float spill=(1.-smoothstep(3.,4.,r))*pow(1.+r*r,-1.5);
        gl_FragColor=vec4(mix(base,tint,strength*spill),1.);
      }`,
  });

  // Sample the same inverse-square falloff and incidence angle for the
  // static CSS room. This only runs when the scene palette changes.
  const rgb = tint
    .toArray()
    .map((v) => Math.round(v * 255))
    .join(' ');
  const stops = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4].map(
    (r) => {
      const fade = 1 - MathUtils.smoothstep(r, 3, 4);
      const alpha = (strength * fade) / (1 + r * r) ** 1.5;
      return `rgb(${rgb} / ${alpha.toFixed(5)}) ${r * 25}%`;
    },
  );
  const extent = radius * 400 + '%';
  const origin = `${centre.x * 100}% ${centre.y * 100}%`;
  const glow = `radial-gradient(ellipse ${extent} ${extent} at ${origin}, ${stops.join(',')})`;
  return {
    material,
    planeZ: bounds.max.z,
    background: `${glow}, linear-gradient(#${topColor}, #${bottomColor})`,
    bottom: '#' + bottomColor,
  };
}
