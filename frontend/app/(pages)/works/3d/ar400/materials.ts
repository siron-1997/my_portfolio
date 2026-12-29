import * as T from 'three';

type Rgb = [number, number, number];
type Finish = [color: Rgb, roughness: number, metalness?: number];

/** 絵コンテの元にした Blender の材質の値 */
const table: Record<string, Finish> = {
  RHousing: [[0.022, 0.0225, 0.0235], 0.5],
  RBattery: [[0.022, 0.0225, 0.0235], 0.52],
  RLatch: [[0.026, 0.026, 0.027], 0.5],
  RDial: [[0.013, 0.013, 0.0135], 0.4],
  RButton: [[0.014, 0.014, 0.015], 0.3],
  RTestButton: [[0.05, 0.01, 0.009], 0.24],
  RRubber: [[0.02, 0.02, 0.021], 0.6],
  RBlackScrew: [[0.018, 0.018, 0.019], 0.34],
  RReflector: [[0.86, 0.84, 0.745], 0.24, 1],
  RPhosphor: [[0.95, 0.8, 0.25], 0.45],
  RLEDBoard: [[0.5, 0.5, 0.48], 0.5],
  RLEDPackage: [[0.7, 0.68, 0.6], 0.4],
  RClip: [[0.62, 0.57, 0.47], 0.26, 1],
  RWire: [[0.62, 0.57, 0.47], 0.3, 1],
  RElectrode: [[0.78, 0.77, 0.74], 0.2, 1],
  RClearLens: [[0.98, 0.98, 0.93], 0.03],
  BTubeGlass: [[0.95, 0.97, 0.96], 0.03],
  BTubeSocket: [[0.8, 0.76, 0.66], 0.45],
  BSensorDome: [[0.7, 0.012, 0.006], 0.08],
  BSensorBase: [[0.55, 0.5, 0.48], 0.35],
  BSensorChip: [[0.03, 0.03, 0.03], 0.3],
  SPrintedFrame: [[0.0175, 0.0175, 0.0185], 0.46],
  SNickel: [[0.66, 0.63, 0.58], 0.16, 1],
  SStainless: [[0.56, 0.55, 0.53], 0.28, 1],
  SAcrylic: [[0.62, 0.66, 0.7], 0.05],
  SPolarizerFilm: [[0.012, 0.012, 0.014], 0.06],
};

/** Blender の AgX Medium High Contrast に近づける。ほかの作品の ShaderChunk は変更しない。 */
export const contrast = `
  #include <tonemapping_fragment>
  #ifdef TONE_MAPPING
    vec3 graded = pow(max(gl_FragColor.rgb, 0.), vec3(1.32));
    gl_FragColor.rgb = max(mix(vec3(dot(graded, vec3(.2126, .7152, .0722))), graded, 1.25), 0.);
  #endif
`;

/** 反射板に映すLED基板。モデルの実形状を正面から一度だけ描く。 */
export function boardReflection(renderer: T.WebGLRenderer, body: T.Group) {
  const board = new T.Scene();
  const camera = new T.OrthographicCamera(-90, 90, 90, -90, 1, 100);
  camera.position.z = 20;
  const target = new T.WebGLRenderTarget(1024, 1024, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const ink: T.MeshBasicMaterial[] = [];
  body.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const name = o.material.name;
    if (!/^M_R(Phosphor|LEDPackage|LEDBoard)$/.test(name)) return;
    const m = new T.MeshBasicMaterial({
      color:
        name === 'M_RPhosphor'
          ? 0xffe9a5
          : name === 'M_RLEDPackage'
            ? 0xf8f6f1
            : 0x35332b,
    });
    ink.push(m);
    const mesh = new T.Mesh(o.geometry, m);
    o.updateWorldMatrix(true, false);
    mesh.applyMatrix4(o.matrixWorld);
    board.add(mesh);
  });
  renderer.setRenderTarget(target);
  renderer.render(board, camera);
  renderer.setRenderTarget(null);
  ink.forEach((m) => m.dispose());
  return target;
}

/** 部品の質感。面に映る柔らかい光はフィルターだけに足し、本体は dim で暗く沈める */
export function finishes(
  materials: Set<T.MeshStandardMaterial>,
  environment: T.Texture,
  background: T.Texture,
  board: T.Texture,
) {
  const uniforms = {
    ledMap: { value: board },
    behind: { value: background },
    screenSize: { value: new T.Vector2() },
    withRefraction: { value: 0 },
    mounted: { value: 0 },
    separated: { value: 0 },
    roomLight: { value: 0 },
    boxAt: { value: new T.Vector3() },
    boxRight: { value: new T.Vector3(1, 0, 0) },
    boxUp: { value: new T.Vector3(0, 1, 0) },
    boxSize: { value: new T.Vector2(1, 1) },
    boxPower: { value: 0 },
    dim: { value: 1 },
    section: { value: 0 },
    detail: { value: 0 },
  };
  const all = [...materials].map((material) => {
    const name = material.name.replace(/^M_/, '');
    const film = name === 'SPolarizerFilm';
    const glass = name === 'SAcrylic';
    const filter = name.startsWith('S');
    const frame = name === 'SPrintedFrame';
    const lens = name === 'RClearLens';
    const steel = name === 'SStainless';
    const plastic = /^R(Housing|Battery|Latch|Dial)$/.test(name);
    // Screws have no UVs or tangent basis. Do not derive anisotropic tangents from a constant UV.
    if (steel && material instanceof T.MeshPhysicalMaterial)
      material.anisotropy = 0;
    if (plastic) material.normalScale.setScalar(0.21);
    if (frame) material.normalScale.setScalar(0.3);
    const finish = table[name];
    if (finish) {
      material.color.setRGB(...finish[0]);
      material.roughness = finish[1];
      material.metalness = finish[2] ?? 0;
    }
    // Retain Blender's baked roughness and tangent-space normals, including UV1.
    if (material.roughnessMap) material.roughness = 1;
    for (const map of [material.map, material.normalMap, material.roughnessMap])
      if (map) map.anisotropy = 4;
    material.side = T.FrontSide;
    material.envMap = environment;
    if (film || glass || /ClearLens|TubeGlass/.test(name)) {
      material.transparent = true;
      material.depthWrite = false;
      material.opacity = name === 'BTubeGlass' ? 0.28 : 0.2;
      if (film || glass) material.side = T.DoubleSide;
    }
    material.customProgramCacheKey = () => `ar400-${name}`;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 localP; varying vec3 worldP; varying vec3 localN;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nlocalP = position; localN = normal; worldP = (modelMatrix * vec4(position, 1.)).xyz;',
        );
      const refraction =
        glass || lens
          ? `
        // Parallel-sided slab. Follow the internal ray to its exit plane in view space.
        vec3 eyeDir = normalize(vViewPosition);
        float cosIn = clamp(dot(eyeDir, normal),0.,1.);
        vec3 bent = refract(-eyeDir, normal, 1./1.49);
        float thickness = ${glass ? '1.' : '1.8'};
        vec3 exitP = -vViewPosition + bent * thickness / max(.55, -dot(normal,bent));
        vec4 ndc = projectionMatrix * vec4(exitP,1.);
        vec2 uvExit = .5 + .5 * ndc.xy / ndc.w;
        vec2 uvEntry = gl_FragCoord.xy / screenSize;
        vec3 transmitted = texture2D(behind,clamp(mix(uvEntry,uvExit,.88),.001,.999)).rgb;
      `
          : '';
      const reflection =
        film || glass
          ? `
 vec3 worldN = normalize((vec4(normal, 0.) * viewMatrix).xyz);
 vec3 toEye = normalize(cameraPosition - worldP);
 vec3 ray = reflect(-toEye, worldN);
 vec3 facing = cross(boxRight, boxUp);
 float den = dot(ray, facing);
 float reach = abs(den) < .0001 ? -1. : dot(boxAt - worldP, facing) / den;
 vec3 hit = worldP + ray * reach - boxAt;
 vec2 soft = vec2(1.) - abs(vec2(dot(hit, boxRight), dot(hit, boxUp))) / boxSize;
 float seen = reach > 0. ? smoothstep(0., 1., soft.x) * smoothstep(0., 1., soft.y) : 0.;
 float fresnel = .04 + .96 * pow(clamp(1. - abs(dot(worldN, toEye)), 0., 1.), 5.);
 float gleam = boxPower * fresnel * seen * ${film ? '1.38' : '.79'};
 ${
   glass
     ? `float side = 1. - smoothstep(.3, .8, abs(localN.z));
 diffuseColor.a = mix(diffuseColor.a, min(1., diffuseColor.a * 2.6), side);`
     : ''
 }
 float edge = 1. - smoothstep(.25, .92, abs(localN.z));
 gleam *= mix(1., .055, section);
 diffuseColor.a *= mix(1., .33, section);
 ${
   glass
     ? `
   ${refraction}
   float grazing = pow(1.-cosIn, 4.);
   float strength = separated * withRefraction;
   vec3 incident = reflect(-toEye,worldN);
   float strip = studio(incident,vec3(-.78,.37,-.50),vec2(.15,.64),.06)
                +studio(incident,vec3(.81,.32,-.48),vec2(.13,.64),.06);
   float edgeLight = 0.005*studio(incident,vec3(.06,-.91,-.412),vec2(.52,.065),.012)
      +studio(incident,vec3(-.1,.776,-.631),vec2(.6,.048),.009);
   float rim = edge*(.07 + .18*grazing) + strip*.65 + edgeLight*edge*40.;
   float reflectance = clamp(.04+.5*grazing+.13*edge,0.,.85);
   float bevel = 4.*edge*(1.-edge);
   float margin = min(abs(localP.z),abs(1.-localP.z));
   float edgeLine = 1.-smoothstep(.012,.085,margin);
   float falloff = smoothstep(.55,.99,length(localP.xy)/91.5);
   float scatter = .55+.45*smoothstep(-.8,.8,incident.y);
   vec3 refracted = mix(transmitted*mix(.84,.48,section), outgoingLight*.32 + vec3(rim*scatter + bevel*.28),reflectance);
   refracted += vec3(.016,.02,.024)*section*edge*scatter;
   refracted += section * vec3(.84,.95,1.) * (.25*edgeLine*edge + .068*falloff*(1.-edge));
   refracted *= mix(1.,.50+.52*falloff,section*(1.-edge));
   // Absorption increases towards the cut edge as the path through the slab lengthens.
   vec3 localEye = toEye * mat3(modelMatrix);
   vec2 inPlane = localEye.xy / max(length(localEye.xy),.001);
   float transverse = dot(localP.xy,vec2(-inPlane.y,inPlane.x));
   float pathLength = 2.*sqrt(max(0.,91.5*91.5-transverse*transverse));
   refracted *= mix(1.,exp(-.004*pathLength),section*(1.-edge));
   outgoingLight = mix(outgoingLight*(1.-mounted*.88),refracted,strength);
   diffuseColor.a = mix(diffuseColor.a,.26+.31*edge+.19*edgeLight*edge,strength);
 `
     : ''
 }
 ${
   film
     ? `
    // The polarizer absorbs the room reflection on its unlit side.
    outgoingLight *= mix(.10,.65,max(roomLight,separated));
    outgoingLight += section*vec3(.015,.021,.023);
 `
     : ''
 }
 float cover = diffuseColor.a + min(gleam, 1.) * (1. - diffuseColor.a);
 outgoingLight = (outgoingLight * diffuseColor.a + vec3(.95, .975, 1.) * gleam) / max(cover, .001);
 diffuseColor.a = cover;`
          : frame
            ? `
            outgoingLight *= mix(1.,1.60,detail) * mix(1.,.68,section);
            outgoingLight += vec3(.015)*detail + vec3(.006)*section;
            outgoingLight *= mix(1.,.7,smoothstep(.5,1.,separated)*(1.-section));
            outgoingLight += vec3(.009)*roomLight;
            outgoingLight *= mix(1.,.44,mounted)*mix(1.,.65,roomLight);
          `
            : filter
              ? `
            vec3 detailN = normalize((vec4(normal,0.) * viewMatrix).xyz);
            vec3 reflected = reflect(normalize(worldP-cameraPosition),detailN);
            float soft = studio(reflected, vec3(-439.,343.,393.),vec2(.23,.23),.18);
            float strip = studio(reflected,vec3(231.,383.,413.),vec2(.055,.36),.11);
            float top = studio(reflected,vec3(-339.,383.,213.),vec2(.20,.06),.11);
            vec3 spec = vec3(1.,.98,.94)*(soft*1.4+strip*2.1+top*1.6);
            float brush = fract(sin(dot(floor(localP*30.),vec3(17.17,9.1,11.7)))*143.31)-.5;
            float facing = abs(normalize(localN).z);
            float cavity = smoothstep(.74,1.02,length(localP.xy));
            vec3 softbox = vec3(1.,.98,.93)*studio(reflected,vec3(.15,.15,1.),vec2(.21,.33),.16);
            vec3 finishLight = ${
              steel
                ? `
              outgoingLight*mix(.36,.17,facing) + spec + softbox*.45 + vec3(.019+.015*brush)
            `
                : `
              (outgoingLight*.068+spec+softbox*.36+vec3(.006+.009*brush))*mix(.003,1.,cavity)
            `
            };
            outgoingLight = mix(outgoingLight,finishLight,detail);
          `
              : lens
                ? `
            ${refraction}
            vec3 ray = reflect(-eyeDir,normal);
            vec3 reflected = normalize((vec4(ray,0.)*viewMatrix).xyz);
            float strip = studio(reflected,vec3(-420.,193.,-260.),vec2(.068,.68),.025)
              +studio(reflected,vec3(430.,163.,-240.),vec2(.053,.68),.025)
              +studio(reflected,vec3(0.,483.,-300.),vec2(.55,.07),.028);
            float fresnel = .04+.96*pow(1.-cosIn,5.);
            float reflectPanel = studio(reflected,vec3(-.31,.79,-.55),vec2(.29,.034),.007)
              +studio(reflected,vec3(-.30,.77,-.59),vec2(.30,.018),.007);
            float sideWall = 1.-smoothstep(.20,.95,abs(localN.z));
            float glint = studio(reflected,vec3(-.29,.741,-.637),vec2(.39,.007),.008);
            float bar = studio(reflected,vec3(-.33,.89,-.29),vec2(.38,.035),.009)
                    +studio(reflected,vec3(-.39,.92,-.08),vec2(.55,.015),.009);
            float contour = 4.*sideWall*(1.-sideWall);
            vec3 coating = outgoingLight*.12 + vec3(strip*4.5 + reflectPanel*5.0 + glint*3.0 + bar*1.5 + .18*sideWall + contour*1.04 + roomLight*.24);
            vec3 panel = mix(transmitted*mix(.92,1.05,roomLight), coating, fresnel);
            panel += roomLight * vec3(.22,.22,.21) * (.008 + 1.14*sideWall);
            outgoingLight = mix(outgoingLight*dim,panel,withRefraction);
            diffuseColor.a = mix(.1,.82,withRefraction);
          `
                : plastic || name.startsWith('Print')
                  ? `
            outgoingLight *= dim * mix(.36,1.05,roomLight);
          `
                  : name === 'RReflector'
                    ? `
            // Trace the reflected direction back to the LED plane in local millimetres.
            vec3 V = normalize(vViewPosition);
            vec3 R = normalize((vec4(reflect(-V, normal),0.)*viewMatrix).xyz);
            vec3 localRay = R * mat3(modelMatrix);
            float depth = max(.0, localP.z + 27.);
            float travel = depth / max(.25,abs(localRay.z));
            vec2 hit = localP.xy + localRay.xy * travel;
            vec2 radial = normalize(hit);
            float radius = length(hit);
            // Mirror the inner and outer walls of the annular reflector.
            float folded = 68. + 6.*(1.-abs(mod((radius-68.)/6.+1.,4.)-2.));
            vec3 bounce = texture2D(ledMap,.5+radial*folded/180.,.4).rgb;
            float incidence = abs(dot(normal,V));
            vec3 base = outgoingLight*mix(.004,.35,roomLight)*(.3+.7*incidence);
            base += roomLight*vec3(.046,.05,.055)*(.45+.55*abs(localN.z));
            outgoingLight = base + bounce*mix(.90,1.58,roomLight);
          `
                    : name === 'RLEDBoard'
                      ? 'outgoingLight *= dim*.14;'
                      : name === 'RPhosphor' || name === 'RLEDPackage'
                        ? 'outgoingLight *= mix(.83,1.06,roomLight);'
                        : name === 'BTubeGlass'
                          ? `
            float rim = clamp(1.-abs(dot(normal, normalize(vViewPosition))),0.,1.);
            outgoingLight *= dim*.69;
            diffuseColor.a = .06+.52*pow(rim,3.);

          `
                          : 'outgoingLight *= dim;';
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <tonemapping_fragment>', contrast)
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 localP; varying vec3 worldP; varying vec3 localN;
uniform vec2 screenSize;
uniform sampler2D behind, ledMap;
uniform mat4 projectionMatrix, modelMatrix;
uniform float mounted, withRefraction, separated, roomLight;
float studio(vec3 dir, vec3 axis, vec2 size, float feather) {
 vec3 n=normalize(axis);
 vec3 right=normalize(cross(vec3(0.,1.,0.),n));
 vec3 up=cross(n,right);
 float facing=dot(dir,n);
 vec2 q=abs(vec2(dot(dir,right),dot(dir,up)))/max(.001,facing);
 vec2 falloff=1.-smoothstep(size*.6,size+feather,q);
 return facing>0. ? falloff.x*falloff.y : 0.;
}
uniform vec3 boxAt; uniform vec3 boxRight; uniform vec3 boxUp; uniform vec2 boxSize; uniform float boxPower; uniform float dim; uniform float section; uniform float detail;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `${reflection}\n#include <opaque_fragment>`,
        );
    };
    return {
      material,
      film,
      glass,
      filter,
      lens,
      metal: /Nickel|Stainless/.test(name),
    };
  });
  const n = new T.Vector3();
  const v = new T.Vector3();
  const c = new T.Vector3();
  const r = new T.Vector3();
  return {
    capture(active: boolean) {
      for (const { material, glass, lens } of all)
        if (glass || lens) material.visible = !active;
    },
    screen(w: number, h: number, active: number) {
      uniforms.screenSize.value.set(w, h);
      uniforms.withRefraction.value = active;
    },
    /** フィルターの面が鏡のように映す位置に、柔らかい光を置く */
    sheen(
      yaw: number,
      z: number,
      camera: T.Vector3,
      s: {
        sheen: number;
        side: number;
        high: number;
        sheenWidth: number;
        sheenHeight: number;
      },
    ) {
      n.set(Math.sin(yaw), 0, Math.cos(yaw));
      c.copy(n).multiplyScalar(z);
      v.copy(camera).sub(c).setY(0).normalize();
      r.copy(n)
        .multiplyScalar(2 * n.dot(v))
        .sub(v)
        .normalize();
      uniforms.boxRight.value.set(r.z, 0, -r.x);
      uniforms.boxAt.value
        .copy(c)
        .addScaledVector(r, 1200)
        .addScaledVector(uniforms.boxRight.value, s.side)
        .setY(s.high);
      uniforms.boxSize.value.set(s.sheenWidth / 2, s.sheenHeight / 2);
      uniforms.boxPower.value = s.sheen;
    },
    /** 映り込みの強さと、透ける材質の濃さ */
    set(v: {
      room: number;
      body: number;
      film: number;
      glass: number;
      section: number;
      detail: number;
      mounted: number;
      separated: number;
    }) {
      for (const { material, film, glass, filter, metal } of all) {
        material.envMapIntensity = metal
          ? 0.9 + 0.5 * v.room
          : filter
            ? 0.05 + 0.3 * v.room
            : material.name.includes('ClearLens')
              ? 0.55
              : 0.35 + 0.05 * v.room;
        if (film) material.opacity = v.film;
        if (glass) material.opacity = v.glass;
      }
      uniforms.roomLight.value = v.room;
      uniforms.separated.value = v.separated;
      uniforms.mounted.value = v.mounted;
      uniforms.dim.value = v.body;
      uniforms.section.value = v.section;
      uniforms.detail.value = v.detail;
    },
  };
}
