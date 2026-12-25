import {
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three';

/**
 * Geo_Terrain の川は X+Z の増加方向に蛇行する。各頂点で川を斜めに
 * 横切る断面と三角形の辺の交点を求め、両岸間の比率と中心線の累積距離を返す。
 * 同じ位置の分割頂点にも同じ値を与え、面の境界で流れを途切れさせない。
 */
export function riverCoordinates(geometry: BufferGeometry) {
  const positions = geometry.getAttribute('position');
  const stations = Array.from(
    { length: positions.count },
    (_, i) => positions.getX(i) + positions.getZ(i),
  );
  const offsets = stations.map((_, i) => positions.getX(i) - positions.getZ(i));
  const sections = new Map<
    number,
    { left: number; width: number; distance: number }
  >();
  const index = geometry.index;
  const vertex = (i: number) => (index ? index.getX(i) : i);
  let previous: number | undefined;
  let center = 0,
    distance = 0;
  for (const s of [...new Set(stations)].sort((a, b) => a - b)) {
    let left = Infinity,
      right = -Infinity;
    for (let i = 0; i < (index?.count ?? positions.count); i++) {
      const a = vertex(i),
        b = vertex(i % 3 === 2 ? i - 2 : i + 1);
      const span = stations[b] - stations[a];
      if (span === 0) continue;
      const t = (s - stations[a]) / span;
      if (t < 0 || t > 1) continue;
      const across = offsets[a] + t * (offsets[b] - offsets[a]);
      left = Math.min(left, across);
      right = Math.max(right, across);
    }
    const mid = (left + right) / 2;
    if (previous !== undefined)
      distance += Math.hypot(s - previous, mid - center) * Math.SQRT1_2;
    sections.set(s, { left, width: right - left, distance });
    previous = s;
    center = mid;
  }
  const uv = new Float32BufferAttribute(
    new Float32Array(positions.count * 2),
    2,
  );
  stations.forEach((s, i) => {
    const row = sections.get(s)!;
    uv.setXY(
      i,
      row.width > 0.001 ? (offsets[i] - row.left) / row.width : 0.5,
      row.distance,
    );
  });
  return uv;
}

export function createRiverMaterial() {
  return new ShaderMaterial({
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      compact: { value: false },
      waterColor: { value: new Color() },
      skyColor: { value: new Color() },
      daylight: { value: 1 },
      travel: { value: 0 },
      rippleTime: { value: 0 },
      strength: { value: 1 },
    },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vRiver;
      varying vec3 vEye;
      void main() {
        vRiver = uv;
        vEye = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
        #include <begin_vertex>
        #include <project_vertex>
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vRiver;
      varying vec3 vEye;
      uniform bool compact;
      uniform vec3 waterColor, skyColor;
      uniform float travel, rippleTime, strength, daylight;

      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                   mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
      }
      void main() {
        #include <logdepthbuf_fragment>
        float x = vRiver.x;
        float s = vRiver.y - travel;
        float bank = smoothstep(.28, .5, abs(x - .5));
        float drift = noise(vec2(x * 4.0, s * .09));
        float u = x + .035 * strength * (drift - .5);
        float current = noise(vec2(u * 12.0, s * .28));
        float ripples = compact ? drift : noise(vec2(u * 6.0 + .3 * sin(rippleTime), (vRiver.y - travel * .78) * .86 + current));
        float detail = 1.0 - smoothstep(.6, 2.5, fwidth(vRiver.y));
        float glint = smoothstep(.64, .86, .65 * current + .35 * ripples) * detail;
        float fresnel = pow(1.0 - abs(normalize(vEye).y), 3.0);
        vec3 deep = waterColor * vec3(.10,.35,.51);
        vec3 shallow = waterColor * vec3(.5,.73,.65);
        vec3 base = mix(deep, shallow, bank * .66 + .28 * drift);
        base *= daylight * (0.82 + .35 * current);
        vec3 water = mix(base, skyColor, .13 + .32 * fresnel);
        water += (skyColor + .45) * daylight * strength * (.55 * glint + .16 * smoothstep(.86,1.,bank) * current);
        gl_FragColor = vec4(water, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}
