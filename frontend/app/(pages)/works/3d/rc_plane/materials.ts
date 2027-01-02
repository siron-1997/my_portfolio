import * as T from 'three';

import type { Shot } from './timeline';

const RAD = Math.PI / 180;
const CENTER = new T.Vector3(0, 0.17, -0.05);
const BOXES = 5;
const vectors = () => Array.from({ length: BOXES }, () => new T.Vector3());

/** 塗装面に映る、縁の柔らかい面光源。カメラと一緒に機体のまわりを回る */
export function softboxes() {
  const uniforms = {
    boxAt: { value: vectors() },
    boxRight: { value: vectors() },
    boxUp: { value: vectors() },
    boxSize: { value: Array.from({ length: BOXES }, () => new T.Vector2()) },
    boxPower: { value: new Array<number>(BOXES).fill(0) },
  };
  const back = new T.Vector3();
  const place = (
    i: number,
    [az, el, distance]: [number, number, number],
    [width, height]: [number, number],
    power: number,
  ) => {
    back.set(
      Math.sin(az * RAD) * Math.cos(el * RAD),
      Math.sin(el * RAD),
      Math.cos(az * RAD) * Math.cos(el * RAD),
    );
    uniforms.boxAt.value[i].copy(CENTER).addScaledVector(back, distance);
    const right = uniforms.boxRight.value[i].set(
      Math.cos(az * RAD),
      0,
      -Math.sin(az * RAD),
    );
    uniforms.boxUp.value[i].copy(back).cross(right);
    uniforms.boxSize.value[i].set(width / 2, height / 2);
    uniforms.boxPower.value[i] = power;
  };
  return {
    /** sweep は登場で光の帯が翼をなでる位置（1 で定位置） */
    set(s: Shot, az: number, level: number, sweep: number) {
      const slide = (1 - sweep) * 70;
      place(0, [az + 140 + slide, 18, 2.6], [0.5, 2.2], 17 * s.rim * level);
      place(1, [az - 140 + slide, 22, 2.6], [0.5, 2.2], 17 * s.rim * level);
      place(
        2,
        [az + 180 + slide, s.ridge, 2.4],
        [2.6, 0.7],
        11 * s.top * level,
      );
      place(3, [az + 165, -26, 2.4], [3.2, 1.6], 1.3 * s.under * level);
      place(4, [az - 50, 38, 3], [1.8, 1.8], 6 * s.key * level);
    },
    /** ghost は透かす量。1 で輪郭だけが残る */
    apply(material: T.MeshStandardMaterial, ghost = { value: 0 }) {
      material.customProgramCacheKey = () => 'rc-plane-skin';
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms, { ghost });
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec3 worldP;',
          )
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nworldP = (modelMatrix * vec4(position, 1.)).xyz;',
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec3 worldP;
uniform vec3 boxAt[${BOXES}]; uniform vec3 boxRight[${BOXES}]; uniform vec3 boxUp[${BOXES}]; uniform vec2 boxSize[${BOXES}]; uniform float boxPower[${BOXES}]; uniform float ghost;`,
          )
          .replace(
            '#include <opaque_fragment>',
            `{
  vec3 n = normalize((vec4(nonPerturbedNormal, 0.) * viewMatrix).xyz);
  vec3 eye = normalize(cameraPosition - worldP);
  vec3 ray = reflect(-eye, n);
  float fresnel = .045 + .955 * pow(1. - clamp(dot(n, eye), 0., 1.), 5.);
  /** 翼の前の縁のように細いところは、映り込みが点々と光るので弱める */
  float smoothness = 1. - smoothstep(.25, .9, length(fwidth(n)));
  vec3 coat = vec3(0.);
  vec3 body = vec3(0.);
  for (int i = 0; i < ${BOXES}; i++) {
    vec3 facing = cross(boxRight[i], boxUp[i]);
    float along = dot(ray, facing);
    float reach = dot(boxAt[i] - worldP, facing) / along;
    if (reach <= 0. || boxPower[i] <= 0.) continue;
    vec3 hit = worldP + ray * reach - boxAt[i];
    vec2 q = abs(vec2(dot(hit, boxRight[i]), dot(hit, boxUp[i])));
    vec2 sharp = 1. - smoothstep(boxSize[i] - .1, boxSize[i] + .06, q);
    vec2 wide = 1. - smoothstep(boxSize[i] * .3, boxSize[i] + 1.1, q);
    coat += boxPower[i] * sharp.x * sharp.y;
    body += boxPower[i] * wide.x * wide.y;
  }
  outgoingLight += vec3(.88, .94, 1.) * (coat * fresnel * smoothness + body * (material.specularColor * .1 + diffuseColor.rgb * .05));
  float rimLine = pow(1. - clamp(abs(dot(n, eye)), 0., 1.), 2.);
  outgoingLight += vec3(.35, .5, .62) * rimLine * ghost;
  diffuseColor.a *= mix(1., .015 + .3 * rimLine, ghost);
}
#include <opaque_fragment>`,
          );
      };
    },
  };
}

/** 床。灯りの輪と、真上から写した機体の影だけを描き、端は背景へ溶かす */
export function ground(shadow: T.Texture) {
  return new T.Mesh(
    new T.CircleGeometry(9, 48).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        shadow: { value: shadow },
        power: { value: 0 },
        room: { value: 0 },
        beam: { value: 0 },
        lift: { value: 0 },
      },
      vertexShader:
        'varying vec2 at; void main(){ at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 at; uniform sampler2D shadow; uniform float power; uniform float room; uniform float beam; uniform float lift;
      void main(){
        vec2 uv = vec2(at.x, -(at.y + .05)) / 2.4 + .5 + vec2(.02, .03) * (1. + lift * 3.);
        float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.55) * 6.283;
        float cover = 0.;
        for (int i = 0; i < 20; i++) {
          float k = (float(i) + .5) / 20.;
          float a = float(i) * 2.39996 + turn;
          vec2 p = uv + vec2(cos(a), sin(a)) * sqrt(k) * (.03 + lift * .22);
          cover += all(lessThan(abs(p - .5), vec2(.5))) ? texture2D(shadow, p).r : 0.;
        }
        cover *= (.86 - lift * .9) / 20.;
        float r = length(at - vec2(0., .3));
        vec3 dark = vec3(.1, .108, .12) * exp(-r * r * .42);
        for (int i = -1; i < 2; i += 2) {
          vec2 q = (at - vec2(.22 * float(i), 1.25 + lift * 2.)) / vec2(.55, 1.05);
          dark += vec3(.34, .35, .36) * beam * .75 * exp(-dot(q, q) * 1.3);
        }
        vec3 bright = vec3(.4, .415, .47) * exp(-r * r * .16);
        vec3 c = mix(dark, bright, room) * (1. - cover);
        float fade = power * (1. - smoothstep(1.4, 4.6 , r));
        gl_FragColor = vec4(c, fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
}

const screen =
  'varying vec2 at; void main(){ at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }';
/** 機体の後ろだけがほのかに明るい背景。後ろの題名を隠さないよう、光だけを足す */
export function backdrop() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      /** 半透明にすると機体より後に描かれるため、混ぜ方だけを指定する */
      transparent: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      uniforms: {
        center: { value: new T.Vector2() },
        aspect: { value: 1 },
        level: { value: 0 },
      },
      vertexShader: screen,
      fragmentShader: `varying vec2 at; uniform vec2 center; uniform float aspect; uniform float level;
      void main(){
        float r = clamp(length((at - center) * vec2(aspect, 1.)) / 1.05, 0., 1.);
        float k = 1. - r * r * r * (r * (r * 6. - 15.) + 10.);
        gl_FragColor = vec4(vec3(.075, .077, .095) * level * k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.55) - .5) / 255.;
      }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** 灯火のにじみ。手前に機体があるところは隠れる */
export function glow(color: T.Color) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
      toneMapped: false,
      uniforms: {
        color: { value: color },
        power: { value: 0 },
        size: { value: 0.1 },
      },
      /** 発光部がレンズの中に埋もれないよう、少し手前に置く */
      vertexShader: `varying vec2 at; uniform float size;
      void main(){ at = position.xy; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xyz *= 1. - .035 / length(p.xyz); p.xy += at * size; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 at; uniform vec3 color; uniform float power;
      void main(){
        float r = length(at);
        float edge = 1. - smoothstep(.55, 1., r);
        float core = exp(-r * r * 420.);
        float halo = .5 * exp(-r * r * 42.) + .13 * exp(-r * r * 7.);
        vec3 c = (mix(color, vec3(1.), .85) * core * 1.4 + color * halo) * power * edge;
        gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0., 1.));
      }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return mesh;
}
