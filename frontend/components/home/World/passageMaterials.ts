import {
  Color,
  DoubleSide,
  LinearSRGBColorSpace,
  type Mesh,
  MeshBasicMaterial,
  type PointLight,
  ShaderMaterial,
  type Texture,
  Vector3,
} from 'three';

import type { Climate, Season } from '@/utils/world/climate';

import { doorway } from './doorway';

type Palette = {
  sky: string[];
  depth: string[];
  tree: string;
  trunk: string;
  river: string;
  bush: string;
  rock: string;
  highlight: string;
  cloud: string;
  opacity: number;
  light: [number, number, number];
  disc: string;
  east: number;
  elevation: number;
  size: number;
};
type Book = Record<Season, Record<Climate['palette'], Palette>>;

const vertexShader = `
varying vec3 w;
varying float seed;
#ifdef GROUND
  uniform mat3 shadowProjection;
  varying vec3 shadowUV;
#endif
#ifdef FACE_COLOR
  varying vec3 paint;
#endif
#ifdef WATER
  varying vec2 flow;
#endif
void main(){
  vec4 p=vec4(position,1.);
  seed=0.;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    seed=fract(dot(instanceMatrix[3].xz,vec2(.231,.787)));
  #endif
  #ifdef FACE_COLOR
    paint=color.rgb;
  #endif
  #ifdef WATER
    flow=uv;
  #endif
  w=(modelMatrix*p).xyz;
  #ifdef GROUND
    shadowUV=shadowProjection*vec3(w.xz,1.);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const fragmentShader = `
varying vec3 w;
varying float seed;
#ifdef GROUND
  uniform sampler2D treeShade;
  uniform vec3 shadeStrength;
  varying vec3 shadowUV;
#endif
#ifdef FACE_COLOR
  varying vec3 paint;
#endif
#ifdef WATER
  varying vec2 flow;
#endif
uniform vec3 depthColors[4],own,highlight,lamp,lampColor,mist;
uniform float mixOwn,hold,lampOnGround,doorAmbient,lampOnDoor,haze,flash,flashX,snow,seconds,rain;
uniform float pixelWidth;
void main(){
  vec3 n=normalize(cross(dFdx(w),dFdy(w)));
  float d=distance(w.xz,cameraPosition.xz);
  vec3 c=mix(depthColors[0],depthColors[1],smoothstep(14.,50.4,d));
  c=mix(c,depthColors[2],smoothstep(50.4,194.75,d));
  c=mix(c,depthColors[3],smoothstep(184.5,370.,d));
  vec3 local=own;
  #ifdef TREES
    local=mix(local,highlight,seed*.62);
    #ifdef FACE_COLOR
      local*=.57+paint.g*2.05;
    #endif
  #endif
  #ifdef DOOR
    local=paint;
  #endif
  c=mix(c,local,mixOwn*(1.-smoothstep(42.,205.*hold,d)));
  float f=dot(n,normalize(vec3(-.6,.5,.35)));
  c*=1.+.42*(f-.35)*(1.-.75*smoothstep(22.4,205.,d));
  vec3 q=lamp-w;
  #ifdef DOOR
    float a=length(q);
    float k=lampOnDoor*exp(-max(0.,a-1.2)/3.6)*(.45+.9*max(0.,dot(n,q/a)));
    c*=doorAmbient+lampColor*vec3(1.21,1.305,1.51)*k;
  #else
    #ifdef WATER
      // Blender's V is arc length, so wavelets follow the bends instead of
      // sliding over the banks. Break the highlights into short runs.
      float lane=flow.x;
      float t=flow.y-seconds*2.85;
      float bend=sin(.73*t)*.09+sin(.29*t)*.07;
      float a=abs(lane-.34-bend)*8.+abs(fract(t/5.5)-.5)*3.9;
      float b=abs(lane-.68+.75*bend)*10.+abs(fract(t/3.7+.3)-.5)*3.1;
      float glint=1.-smoothstep(.62,1.,min(a,b));
      c=c*(.91+.06*sin(flow.y*.75-seconds*1.2+lane*9.))+vec3(.23,.25,.28)*glint;
      if(rain>0. && d<100.){
        // Each patch of water gets a new impact position and a quiet
        // interval between drops. Heavy rain shortens that interval.
        vec2 cell=w.xz*1.7;
        float jitter=fract(sin(dot(floor(cell),vec2(13.27,47.51)))*3647.19);
        float clock=seconds*(.37+rain*1.14)*(.78+jitter*.42)+jitter;
        vec2 offset=fract(sin(vec2(3.8,9.6)*(floor(clock)+jitter))*2391.5);
        float phase=fract(clock)*(2.4-1.23*rain);
        float radius=length(fract(cell)-(.32+.36*offset));
        float ring=1.-smoothstep(.012,.047+d*.0004,abs(radius-.31*phase));
        c+=vec3(.31,.35,.4)*ring*max(0.,1.-phase)*rain;
      }
    #endif
    #ifdef TREES
      c=mix(c,mist,.53*snow*smoothstep(.22,.61,n.y+seed*.25));
    #endif
    #ifdef GROUND
      c*=1.-rain*.13*max(0.,n.y);
      c=mix(c,mist,snow*.48*smoothstep(.45,.97,n.y));
      c*=1.-shadeStrength*texture2DProj(treeShade,shadowUV).r;
    #endif
    c+=lampColor*lampOnGround*exp(-dot(q,q)/62.)*(.35+.65*max(0.,dot(n,normalize(q))));
  #endif
  c=mix(c,mist,haze*smoothstep(7.,140.,d));
  float glow=1.-smoothstep(0.,.58,abs(gl_FragCoord.x/pixelWidth-flashX));
  gl_FragColor=vec4(c+vec3(.64,.74,1.)*flash*(.12+.88*glow)*(.48+.52*max(n.y,0.)),1.);
}`;

// Blender supplies the individual silhouettes, pivots, reveal order and
// relative speeds. Wrap each cloud as a whole outside the visible frustum.
const cloudVertex = `
uniform float cover, drift;
varying vec2 face;
void main(){
  float span=-position.z*2.8;
  float visible=smoothstep(color.g-.075,color.g+.075,cover)*smoothstep(0.,.1,cover);
  vec2 center=uv;
  center.x=mod(center.x+drift*color.b+.5*span,span)-.5*span;
  vec2 scale=mix(vec2(.39,.48),vec2(1.1,1.08),cover)*(.7+.3*visible);
  vec2 xy=center+(position.xy-uv)*scale;
  face=vec2(color.r,visible);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(xy,position.z,1.);
}`;
const cloudFragment = `
uniform vec3 tint;
uniform float opacity, flash, flashX;
uniform float pixelWidth;
varying vec2 face;
void main(){
  float glow=1.-smoothstep(0.,.37,abs(gl_FragCoord.x/pixelWidth-flashX));
  vec3 cloud=tint*mix(.75,1.055,face.x);
  cloud+=vec3(.63,.78,1.)*glow*flash*(1.9-face.x);
  gl_FragColor=vec4(cloud,face.y*opacity);
}`;

const color = (hex: string) =>
  new Color().setHex(Number.parseInt(hex, 16), LinearSRGBColorSpace);

export function passageMaterials(
  source: string,
  light: PointLight,
  climate: Climate,
  aperture: Mesh,
  shade: { mask: Texture; projection: number[] },
) {
  const palette: Book = JSON.parse(source);
  const p = palette[climate.season][climate.palette];
  const room = doorway(aperture, light, p.light[2]);
  const shared = {
    depthColors: { value: p.depth.map(color) },
    highlight: { value: color(p.highlight) },
    lamp: { value: light.getWorldPosition(new Vector3()) },
    lampColor: {
      value: light.color
        .clone()
        .convertLinearToSRGB()
        .multiplyScalar(light.intensity / 120),
    },
    mist: { value: color(p.sky[p.sky.length - 1]) },
    lampOnGround: { value: p.light[0] },
    doorAmbient: { value: p.light[1] },
    lampOnDoor: { value: p.light[2] },
    snow: { value: climate.season === 'winter' ? 1 : climate.snow ? 0.65 : 0 },
    seconds: { value: 0 },
    flash: { value: 0 },
    flashX: { value: 0.5 },
    pixelWidth: { value: 1 },
    rain: { value: climate.rain },
    drift: { value: 0 },
    haze: { value: climate.haze },
  };
  const surface = (
    hex: string,
    mixOwn = 1,
    hold = 1,
    defines: Record<string, number> = {},
  ) =>
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines,
      side: DoubleSide,
      toneMapped: false,
      vertexColors: !!defines.FACE_COLOR,
      uniforms: {
        ...shared,
        own: { value: color(hex) },
        mixOwn: { value: mixOwn },
        hold: { value: hold },
      },
    });
  const flat = (hex: string, opacity = 1) =>
    new MeshBasicMaterial({
      color: '#' + hex,
      transparent: opacity < 1,
      opacity,
      side: DoubleSide,
      depthWrite: opacity === 1,
      toneMapped: false,
      forceSinglePass: true,
    });

  function drift(flake: boolean) {
    const firefly = !flake && climate.season === 'summer';
    const shade = flake
      ? 'fffaff'
      : climate.season === 'spring'
        ? 'ffdede'
        : firefly
          ? 'ffe78b'
          : 'ffb343';
    return new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      toneMapped: false,
      uniforms: {
        seconds: shared.seconds,
        tint: { value: color(shade) },
        wind: { value: climate.wind },
        speed: { value: flake ? 0.095 : firefly ? -0.013 : 0.05 },
      },
      vertexShader: `
        uniform float seconds,wind,speed;
        varying float opacity;
        void main(){
          float seed=fract(position.z*133.7);
          float phase=fract(seed+seconds*speed*(.7+.5*seed));
          vec3 p=position;
          p.y+= (phase-.5)*position.z*1.24;
          p.x+= (.2+.65*seed)*sin(seed*42.+seconds*1.14)+wind*(phase-.5)*.27;
          opacity=smoothstep(0.,.16,min(phase,1.-phase))*(.63+.31*sin(seed*19.+seconds*1.3));
          gl_Position=projectionMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying float opacity;
        uniform vec3 tint;
        void main(){ gl_FragColor=vec4(tint,opacity); }`,
    });
  }
  // Only the ground samples the bake. The door light and fog are added later.
  const ground = surface('000000', 0, 1, { GROUND: 1 });
  const strength = climate.palette === 'night' ? 0.42 : climate.thick ? 0.5 : 1;
  ground.uniforms.shadowProjection = { value: shade.projection };
  ground.uniforms.treeShade = { value: shade.mask };
  ground.uniforms.shadeStrength = {
    value: new Vector3(0.4, 0.34, 0.24).multiplyScalar(strength),
  };
  const materials = {
    Ground: ground,
    Water: surface(p.river, 0.92, 2.4, { WATER: 1 }),
    Needles: surface(p.tree, 0.83, 1, { TREES: 1 }),
    Bark: surface(p.trunk, 1, 1.4),
    Spruce: surface(p.tree, 0.94, 1, { TREES: 1, FACE_COLOR: 1 }),
    Bush: surface(p.bush, 0.9),
    Rock: surface(p.rock, 0.85),
    Paint: surface('000000', 1, 1.6, { DOOR: 1, FACE_COLOR: 1 }),
    // The opaque opening stays behind the outward-swinging panel.
    Portal: room.material,
    Disc: flat(p.disc),
    Stars: flat('fff9e4', 0.83 * (1 - climate.cover)),
    Cloud: new ShaderMaterial({
      vertexShader: cloudVertex,
      fragmentShader: cloudFragment,
      side: DoubleSide,
      transparent: true,
      forceSinglePass: true,
      toneMapped: false,
      depthWrite: false,
      vertexColors: true,
      uniforms: {
        drift: shared.drift,
        flash: shared.flash,
        flashX: shared.flashX,
        pixelWidth: shared.pixelWidth,
        tint: { value: color(p.cloud) },
        cover: { value: climate.cover },
        opacity: {
          value: Math.min(0.95, p.opacity * (0.84 + 0.39 * climate.cover)),
        },
      },
    }),
    Flurry: drift(true),
    Foliage: drift(false),
  };
  const stops =
    p.sky.length === 4
      ? [0, 0.45, 0.8, 1]
      : p.sky.length === 3
        ? [0, 0.5, 1]
        : [0, 1];
  const sky =
    'radial-gradient(ellipse 42% 58% at var(--flash-x,50%) 14%, rgb(208 224 255 / var(--flash,0)), transparent), linear-gradient(' +
    p.sky
      .map(
        (shade, i) =>
          '#' + shade + ' calc(var(--horizon, 60%) * ' + stops[i] + ')',
      )
      .join(',') +
    ')';
  return { materials, sky, p, shared, room };
}
