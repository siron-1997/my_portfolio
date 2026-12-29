import * as T from 'three';

import { mix, pulse, span } from './timeline';

/**
 * 光の波。明るい線と、軸との間に張った薄い膜で、揺れる向きを見せる。
 * 金は縦の揺れ、青と紫はほかの向き、赤と緑は物の色。
 */
const GOLD = new T.Color(1, 0.62, 0.17);
const OTHERS: [T.Color, number][] = [
  [new T.Color(0.12, 0.34, 1), 0],
  [new T.Color(0.46, 0.2, 1), 45],
  [new T.Color(0.06, 0.62, 0.9), 135],
];
const RED = new T.Color(1, 0.1, 0.06);
const GREEN = new T.Color(0.04, 0.8, 0.45);
const WAVELENGTH = 52;
/** 光がフィルムを通る位置 */
const spots = [72, 132, 342, 192, 252].map((a) => {
  const r = (a * Math.PI) / 180;
  return new T.Vector2(70 * Math.cos(r), 70 * Math.sin(r));
});

const vertexShader = `
uniform vec2 at; uniform vec2 swing; uniform float from; uniform float to;
uniform float amp; uniform float phase; uniform float width; uniform float sheet;
varying float along; varying float across;
vec3 curve(float k){
  float z = mix(from, to, k);
  float d = amp * sin(6.2831853 * z / ${WAVELENGTH}. + phase);
  return vec3(at + swing * d, z);
}
void main(){
  along = position.x; across = position.y;
  vec3 p = curve(along);
  if (sheet > .5) {
    p = mix(vec3(at, p.z), p, across);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  } else {
    vec4 a = modelViewMatrix * vec4(curve(along - .002), 1.);
    vec4 b = modelViewMatrix * vec4(curve(along + .002), 1.);
    vec4 c = modelViewMatrix * vec4(p, 1.);
    c.xyz += normalize(cross(b.xyz - a.xyz, c.xyz)) * across * width;
    gl_Position = projectionMatrix * c;
  }
}`;
const fragmentShader = `
uniform vec3 color; uniform float power; uniform float sheet; uniform float from; uniform float to;
uniform vec2 fade; varying float along; varying float across;
void main(){
  float size = abs(to - from);
  float s = along * size;
  float a = power * (fade.x > 0. ? smoothstep(0., fade.x, s) : 1.) * (fade.y > 0. ? smoothstep(0., fade.y, size - s) : 1.);
  if (sheet > .5) gl_FragColor = vec4(color * a * mix(.03, .24, across), 1.);
  else {
    float r = abs(across);
    float core = 1. - smoothstep(.045, .13, r);
    float glow = exp(-r * r * 14.) * .38 + exp(-r * 3.2) * .22 * (1. - r);
    gl_FragColor = vec4((mix(color, vec3(1.), .42) * core + color * glow) * a, 1.);
  }
}`;

const strip = (side: [number, number]) => {
  const n = 220;
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    points.push(i / n, side[0], 0, i / n, side[1], 0);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setIndex(index);
  return g;
};
const additive = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
  toneMapped: false,
};

type Wave = {
  set: (v: {
    power: number;
    to?: number;
    angle?: number;
    phase: number;
    amp?: number;
  }) => void;
};

export function waves(parent: T.Object3D) {
  const group = new T.Group();
  parent.add(group);
  const line = strip([-1, 1]);
  const sheet = strip([0, 1]);
  const trash: { dispose(): void }[] = [line, sheet];

  /** order はフィルムより奥（1）か手前（6）か */
  const wave = (
    at: T.Vector2,
    color: T.Color,
    angle: number,
    from: number,
    to: number,
    order: number,
    options: { amp?: number; width?: number; fade?: [number, number] } = {},
  ): Wave => {
    const uniforms = {
      at: { value: at },
      swing: { value: new T.Vector2() },
      from: { value: from },
      to: { value: to },
      amp: { value: options.amp ?? 13 },
      phase: { value: 0 },
      width: { value: options.width ?? 5.5 },
      color: { value: color },
      power: { value: 0 },
      fade: { value: new T.Vector2(...(options.fade ?? [70, 0])) },
    };
    const pair = [line, sheet].map((geometry, i) => {
      const material = new T.ShaderMaterial({
        ...additive,
        vertexShader,
        fragmentShader,
        uniforms: { ...uniforms, sheet: { value: i } },
      });
      const mesh = new T.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      trash.push(material);
      group.add(mesh);
      return mesh;
    });
    return {
      set({ power, to: end = to, angle: turn = angle, phase, amp }) {
        for (const mesh of pair)
          mesh.visible = power > 0.004 && Math.abs(end - from) > 2;
        const a = (turn * Math.PI) / 180;
        uniforms.swing.value.set(Math.cos(a), Math.sin(a));
        uniforms.power.value = power;
        uniforms.to.value = end;
        uniforms.phase.value = phase;
        if (amp !== undefined) uniforms.amp.value = amp;
      },
    };
  };

  /** 円板に、通す向きを表す細い線と、当たった光のにじみを描く */
  const disc = (z: number, order: number, body: string) => {
    const uniforms = {
      lines: { value: 0 },
      hit: { value: 0 },
      turn: { value: 0 },
      stop: { value: 0 },
      spots: { value: spots },
    };
    const material = new T.ShaderMaterial({
      ...additive,
      uniforms,
      vertexShader: `varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 p; uniform float lines; uniform float hit; uniform float turn; uniform float stop; uniform vec2 spots[5];
      float stripe(float x){ float w = max(fwidth(x), .02); return 1. - smoothstep(.22, .22 + w * 1.5, abs(mod(x, 4.) - 2.)); }
      void main(){ vec3 c = vec3(0.); float r = length(p); ${body} gl_FragColor = vec4(c, 1.); }`,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(190, 190), material);
    mesh.position.z = z;
    mesh.renderOrder = order;
    trash.push(material, mesh.geometry);
    group.add(mesh);
    return { mesh, uniforms };
  };
  const film = disc(
    9.6,
    5,
    `float ring = smoothstep(52.5, 53.5, r) * (1. - smoothstep(88., 89., r));
     c += vec3(1., .6, .16) * ring * lines * stripe(p.x);
     for (int i = 0; i < 5; i++) { float d = distance(p, spots[i]); c += vec3(1., .62, .2) * ring * hit * exp(-d * d / 70.); }`,
  );
  const plate = disc(
    9,
    7,
    `float inside = 1. - smoothstep(42.4, 43.2, r);
     c += vec3(.45, .68, 1.) * lines * (inside * (.05 + .42 * stripe(p.x * cos(turn) + p.y * sin(turn))) + 1.25 * smoothstep(41.6, 42.2, r) * (1. - smoothstep(43.4, 44., r)) + .16 * exp(-pow(abs(r - 43.) / 4., 2.)));
     float d = distance(p, vec2(0., 18.)); c += vec3(1., .66, .28) * inside * (hit * .35 * exp(-d * d / 60.) + stop * 1.1 * exp(-d * d / 130.));
     float a = distance(p, vec2(-17., -14.)), b = distance(p, vec2(17., -14.));
     c += inside * hit * .32 * (vec3(1., .1, .06) * exp(-a * a / 50.) + vec3(.04, .8, .45) * exp(-b * b / 50.));`,
  );

  const incoming = spots.map((at) => ({
    others: OTHERS.map(([color, angle]) =>
      wave(at, color, angle, -250, 6, 1, { fade: [80, 10], width: 4.2 }),
    ),
    upright: wave(at, GOLD, 90, -250, 6, 1, { fade: [80, 0], width: 4.6 }),
    passed: wave(at, GOLD, 90, 9, 240, 6, { fade: [0, 60] }),
  }));
  const top = new T.Vector2(0, 18);
  const glare = wave(top, GOLD, 90, 215, 10, 8, { fade: [60, 0] });
  const glareOn = wave(top, GOLD, 90, 8, -150, 1, { fade: [0, 40] });
  const colors = [
    { at: new T.Vector2(-17, -14), color: RED },
    { at: new T.Vector2(17, -14), color: GREEN },
  ].map(({ at, color }) => ({
    bundle: [0, 45, 90, 135].map((angle) => ({
      angle,
      wave: wave(at, color, angle, 215, 10, 8, { amp: 10, width: 3.8 }),
    })),
    on: wave(at, color, 90, 8, -150, 1, { amp: 10, fade: [0, 40], width: 5 }),
  }));

  return {
    /** 0〜1：レンズ側の偏光板を回した割合 */
    turnAt: (t: number) => span(t, 5.02, 5.34),
    update(t: number) {
      const show = pulse(t, 3.3, 3.5, 5.55, 5.72);
      group.visible = show > 0;
      if (!group.visible) return;
      const phase = -t * 16;
      const out = pulse(t, 3.3, 3.5, 4.52, 4.68);
      const reach = mix(-250, 6, span(t, 3.32, 3.8));
      const pass = mix(9, 240, span(t, 3.95, 4.35));
      const passed = out * span(t, 3.93, 4.02);
      for (const { others, upright, passed: on } of incoming) {
        for (const w of others) w.set({ power: 0.85 * out, to: reach, phase });
        upright.set({ power: 0.95 * out, to: reach, phase });
        on.set({ power: 1.25 * passed, to: pass, phase });
      }
      film.uniforms.lines.value = 0.34 * show;
      film.uniforms.hit.value = 0.95 * passed;

      const back = pulse(t, 4.56, 4.7, 5.55, 5.7);
      const arrive = mix(215, 10, span(t, 4.58, 4.76));
      const leave = mix(8, -150, span(t, 4.74, 4.88));
      const turn = span(t, 5.02, 5.34) * 90;
      const through = Math.cos((turn * Math.PI) / 180);
      const reverse = t * 16;
      glare.set({ power: 1.25 * back, to: arrive, phase: reverse });
      glareOn.set({
        power: 1.25 * back * through ** 2,
        to: leave,
        phase: reverse,
        angle: 90 + turn,
        amp: 13 * through,
      });
      for (const { bundle, on } of colors) {
        for (const { angle, wave: w } of bundle)
          w.set({ power: 0.75 * back, to: arrive, phase: reverse, angle });
        on.set({
          power: 1.2 * back,
          to: leave,
          phase: reverse,
          angle: 90 + turn,
          amp: mix(10, 13, turn / 90),
        });
      }
      const seen = pulse(t, 4.52, 4.68, 5.55, 5.7);
      plate.mesh.visible = seen > 0;
      plate.uniforms.lines.value = seen;
      plate.uniforms.turn.value = (turn * Math.PI) / 180;
      plate.uniforms.hit.value = back * span(t, 4.72, 4.8);
      plate.uniforms.stop.value = back * (1 - through ** 2);
    },
    dispose() {
      parent.remove(group);
      for (const item of trash) item.dispose();
    },
  };
}
