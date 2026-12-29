import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import {
  footerOffset,
  nearest,
  productFrame,
  progress,
  rotationKeys,
  type TourInput,
} from '../_tour/tour';
import { boardReflection, contrast, finishes } from './materials';
import {
  chapters,
  holds,
  LENGTH,
  mix,
  pulse,
  shotAt,
  SNAP_AT,
  span,
} from './timeline';
import { waves } from './waves';

const HEADER = 65;
const RAD = Math.PI / 180;
const screen = `varying vec2 at; void main(){ at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`;

/** 名前を付ける位置。z は部品の動きに合わせて足す */
const anchors: Record<
  string,
  { part?: string; at: [number, number, number]; range: [number, number] }
> = {
  upright: { at: [0, 82, 175], range: [4.25, 4.5] },
  plate: { at: [0, 43, 9], range: [4.76, 5.55] },
  glare: { at: [0, 34, 118], range: [4.78, 5.02] },
  color: { at: [0, -50, 112], range: [4.78, 5.02] },
  top: { part: 'OuterTop', at: [0, 97, 9], range: [6, 6.48] },
  upper: { part: 'AcrylicTop', at: [0, 91.5, 8], range: [6, 6.48] },
  film: { part: 'PolarizerFilm', at: [0, 91.5, 7.5], range: [6, 6.48] },
  lower: { part: 'AcrylicBottom', at: [0, 91.5, 7], range: [6, 6.48] },
  bottom: { part: 'OuterBottom', at: [0, 93, 3], range: [6, 6.48] },
  thickUpper: { part: 'AcrylicTop', at: [0, 93.7, 8.1], range: [6.9, 7.34] },
  thickFilm: { part: 'PolarizerFilm', at: [0, 93.7, 7.5], range: [6.9, 7.34] },
  thickLower: { part: 'AcrylicBottom', at: [0, 93.7, 6.8], range: [6.9, 7.34] },
};

export function start(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  input: TourInput,
  onChapter: (n: number) => void,
  onStatus: (s: string) => void,
  onProgress: (event: ProgressEvent) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.5;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(20, 1, 5, 6000);
  const trash: { dispose(): void }[] = [renderer];
  const pmrem = new T.PMREMGenerator(renderer);
  const roomScene = new RoomEnvironment();
  const environment = pmrem.fromScene(roomScene);
  roomScene.dispose();
  pmrem.dispose();
  trash.push(environment);

  /** 被写体の後ろだけがほのかに明るい背景 */
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        center: { value: new T.Vector2() },
        aspect: { value: 1 },
        level: { value: 0 },
      },
      vertexShader: screen,
      fragmentShader: `varying vec2 at; uniform vec2 center; uniform float aspect; uniform float level;
      void main(){
        float r = clamp(length((at - center) * vec2(aspect, 1.)) / mix(.967,.89,smoothstep(.8,3.4,level)), 0., 1.);
        float k = 1. - r * r * r * (r * (r * 6. - 15.) + 10.);
        gl_FragColor = vec4(vec3(.077, .079, .092) * level * k * mix(1.08-.14*smoothstep(.5,.75,level),1.32,smoothstep(.8,3.4,level)), 1.);
        ${contrast}
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.55) - .5) / 255.;
      }`,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  const rims = [
    [-420, 193, -260, 1.5],
    [430, 163, -240, 1.4],
    [0, 483, -300, 1.1],
  ].map(([x, y, z, power]) => {
    const l = new T.DirectionalLight(0xf0f4ff, 1);
    l.position.set(x, y, z);
    scene.add(l);
    return { l, power };
  });
  const fill = new T.DirectionalLight(0xffffff, 1);
  fill.position.set(-650, 463, 900);
  scene.add(fill);

  const rig = new T.Group();
  const body = new T.Group();
  const filter = new T.Group();
  rig.add(body, filter);
  scene.add(rig);

  /** 比較写真。フィルターの穴の中だけ、偏光ありの写真に替わる */
  const photoUniforms = {
    without: { value: null as T.Texture | null },
    with_: { value: null as T.Texture | null },
    power: { value: 0 },
    toFilter: { value: new T.Matrix4() },
  };
  const photo = new T.Mesh(
    new T.PlaneGeometry(836, 470),
    new T.ShaderMaterial({
      uniforms: photoUniforms,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `varying vec2 at; varying vec3 world; void main(){ at = uv; world = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.); }`,
      fragmentShader: `varying vec2 at; varying vec3 world; uniform sampler2D without; uniform sampler2D with_; uniform float power; uniform mat4 toFilter;
      void main(){
        vec3 a = (toFilter * vec4(cameraPosition, 1.)).xyz;
        vec3 b = (toFilter * vec4(world, 1.)).xyz;
        vec2 hit = mix(a, b, (4. - a.z) / (b.z - a.z)).xy;
        float inside = 1. - smoothstep(47., 47.4, length(hit));
        vec3 c = mix(texture2D(without, at).rgb, texture2D(with_, at).rgb, inside);
        gl_FragColor = vec4(c * power * (1. - smoothstep(.32, .52, length(at - .5))), power);
        #include <colorspace_fragment>
      }`,
    }),
  );
  photo.position.set(0, -42, -900);
  photo.renderOrder = -5;
  scene.add(photo);

  /** 発光管と、まわりのにじみ */
  const tube = new T.Mesh(
    new T.TorusGeometry(67.5, 3.4, 16, 140),
    new T.MeshBasicMaterial({ toneMapped: false }),
  );
  tube.position.z = -15.6;
  const spill = new T.PointLight(0xfff0da, 0, 900, 1.4);
  spill.position.z = 60;
  const halo = new T.Mesh(
    new T.PlaneGeometry(420, 420),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      uniforms: { power: { value: 0 } },
      vertexShader: `varying vec2 at; void main(){ at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 at; uniform float power;
      void main(){ float r = length(at); float d = (r - 70.) / (r < 70. ? 14. : 40.); gl_FragColor = vec4(vec3(1., .93, .8) * power * (.34 * exp(-d * d) + .07 * exp(-r * r / 14000.) * smoothstep(40., 90., r)), 1.); }`,
    }),
  );
  halo.renderOrder = 20;
  body.add(tube);
  /** 灯りの数が変わると全材質の準備がやり直しになるため、常に置いておく */
  rig.add(spill);
  scene.add(halo);

  /** 最後の場面の床の影 */
  const floor = new T.Mesh(
    new T.PlaneGeometry(900, 700),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { power: { value: 0 } },
      vertexShader: `varying vec2 at; void main(){ at = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 at; uniform float power; void main(){ float r = length(at * vec2(2.6, 3.2) + vec2(-.12, -.1)); gl_FragColor = vec4(0., 0., 0., power * (1. - smoothstep(0., 1., r))); }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -137;
  floor.renderOrder = -4;
  scene.add(floor);

  // Layer and cover refraction use the linear scene behind the transparent parts.
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float')
      ? T.HalfFloatType
      : T.UnsignedByteType,
    depthBuffer: true,
  });
  const light = waves(filter);
  trash.push(target);
  for (const m of [backdrop, photo, tube, halo, floor])
    trash.push(m.geometry, m.material);

  const events = new AbortController();
  const options = { signal: events.signal };
  let closed = false;
  let frame = 0;
  let free = false;
  let drag = false;
  let dx = 0;
  let dy = 0;
  function move(x: number, y: number) {
    if (!free) return;
    dx += x * 0.01;
    dy = T.MathUtils.clamp(dy + y * 0.006, -0.9, 1.2);
  }
  rotationKeys(canvas, events.signal, move);
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!free) return;
      canvas.setPointerCapture(e.pointerId);
      drag = true;
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!drag) return;
      move(e.movementX, e.movementY);
    },
    options,
  );
  canvas.addEventListener('lostpointercapture', () => (drag = false), options);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let old = '';
  const refresh = () => {
    old = '';
  };
  const loader = new T.TextureLoader();
  for (const [key, name] of [
    ['without', 'without'],
    ['with_', 'with'],
  ] as const) {
    const map = loader.load(`/images/ar400/${name}.jpg`, refresh);
    map.colorSpace = T.SRGBColorSpace;
    photoUniforms[key].value = map;
    trash.push(map);
  }

  const draco = new DRACOLoader().setDecoderPath('/draco/');
  trash.push(draco);
  const disposeModel = (group: T.Object3D) => {
    group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.roughnessMap?.dispose();
        m.dispose();
      }
    });
  };
  const release = () => {
    // 光源と波はそれぞれの管理元で破棄する。
    body.remove(tube);
    light.dispose();
    disposeModel(body);
    disposeModel(filter);
    for (const item of trash.reverse()) item.dispose();
  };

  new GLTFLoader()
    .setDRACOLoader(draco)
    .loadAsync('/models/ar400.glb', onProgress)
    .then(async ({ scene: model, animations }) => {
      if (closed) {
        disposeModel(model);
        return;
      }
      const materials = new Set<T.MeshStandardMaterial>();
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        materials.add(o.material);
        if (/Film|Acrylic/.test(o.material.name)) o.renderOrder = 3;
        if (o.material.name.includes('ClearLens')) o.renderOrder = 2;
      });
      // Bind the two Blender rigs to the existing lighting groups.
      const anchorsZ = new Map<string, { object: T.Object3D; z: number }>();
      for (const [group, name] of [
        [body, 'Rig_AR400Move'],
        [filter, 'Rig_FilterMove'],
      ] as const) {
        const source = model.getObjectByName(name);
        if (!source) throw new Error(name);
        group.name = name;
        for (const object of [...source.children]) {
          group.add(object);
          anchorsZ.set(object.name.slice(3), { object, z: object.position.z });
        }
      }
      const mixer = new T.AnimationMixer(rig);
      const moves = animations.map((clip) => {
        const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1).play();
        action.paused = true;
        action.clampWhenFinished = true;
        return { action, assembly: clip.tracks[0].name.startsWith('Rig_') };
      });
      trash.push({
        dispose() {
          mixer.stopAllAction();
          mixer.uncacheRoot(rig);
        },
      });
      const board = boardReflection(renderer, body);
      trash.push(board);
      const finish = finishes(
        materials,
        environment.texture,
        target.texture,
        board.texture,
      );
      const find = <E extends HTMLElement>(q: string) => [
        ...root.querySelectorAll<E>(q),
      ];
      const copies = find('[data-from]').map((el) => ({
        el,
        from: Number(el.dataset.from),
        to: Number(el.dataset.to),
      }));
      const labels = find('[data-label]').map((el) => ({
        el,
        ...anchors[el.dataset.label ?? ''],
      }));
      const [eye] = find('[data-eye]');
      const [split] = find('[data-split]');
      const slider = split.querySelector('input')!;
      let atComparison = false;
      let startTime = performance.now();
      const point = new T.Vector3();
      const aim = new T.Vector3();
      let scroll = -1;
      let pull = 0;
      let snapped = -1;
      let wasAttached = false;
      let last = performance.now();
      let explode = 0;
      let attach = 0;
      let glowing = 0;
      let lastChapter = -1;
      let lastSeek = input.seek;

      // The linear refraction pass needs different programs from the screen.
      // Queue the layers first, then the housing, one part per frame. Keep
      // drawing normally, even if the user seeks ahead during the intro.
      const warmup = [backdrop, filter, ...body.children, halo, floor];
      const draw = (now: number) => {
        frame = requestAnimationFrame(draw);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const rect = root.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= h) return;
        if (scroll >= 0 && warmup.length) {
          const previous = renderer.getRenderTarget();
          renderer.setRenderTarget(target);
          try {
            renderer.compile(warmup.shift()!, camera, scene);
          } finally {
            renderer.setRenderTarget(previous);
          }
        }
        const footer = footerOffset(root, h, rect.bottom);
        const goal = T.MathUtils.clamp(
          (-rect.top / (rect.height - h)) * LENGTH,
          0,
          LENGTH,
        );
        const reduced = motion.matches;
        const seek = lastSeek !== input.seek;
        if (seek || scroll < 0) {
          lastSeek = input.seek;
          scroll = goal;
          if (goal < 0.01) startTime = now;
          pull = Number(goal >= SNAP_AT);
          wasAttached = !!pull;
          snapped = pull ? 0 : -1;
        }
        const ease = (v: number, to: number, speed = 10) =>
          reduced || Math.abs(v - to) < 0.0005
            ? to
            : T.MathUtils.damp(v, to, speed, dt);
        if (reduced) scroll = nearest(holds, goal);
        else scroll = scroll < 0 ? goal : ease(scroll, goal, 11);
        const t = scroll;

        const chapter = chapters.findLastIndex((at) => t >= at - 0.001);
        if (chapter !== lastChapter) onChapter((lastChapter = chapter));
        const last8 = t >= 12.44;
        free = last8 && input.buttons[3];
        if (!free) {
          drag = false;
          dx = ease(dx, 0, 8);
          dy = ease(dy, 0, 8);
        }
        explode = ease(explode, Number(last8 && input.buttons[0]), 5);
        attach = ease(attach, Number(last8 && input.buttons[1]), 9);
        glowing = ease(glowing, Number(last8 && input.buttons[2]), 8);
        const on = t >= SNAP_AT;
        // しきい値を越えた瞬間から100ms。前フレームの待ち時間は含めない。
        if (reduced) pull = Number(on);
        else if (wasAttached === on)
          pull = T.MathUtils.clamp(pull + ((on ? 1 : -1) * dt) / 0.1, 0, 1);
        wasAttached = on;
        if (pull < 1) snapped = -1;
        else if (snapped < 0) snapped = reduced ? 0 : now;
        const since = snapped > 0 ? Math.min(0.5, (now - snapped) / 1000) : 0.5;
        const intro = reduced
          ? 1
          : Math.min(1, Math.max(t * 3, (now - startTime) / 2600));
        const area = last8 ? productFrame(root, w, h, footer) : null;
        const state = [
          area?.height,
          area?.width,
          t,
          w,
          h,
          footer,
          dx,
          dy,
          explode,
          attach,
          glowing,
          pull,
          since,
          intro,
        ].join();
        if (state === old) return;
        old = state;
        progress(input, chapters, chapter, t);

        for (const { el, from, to } of copies) {
          const a = pulse(t, from - 0.07, from, to, to + 0.07);
          el.style.opacity = String(a);
          el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
        }
        const turn = light.turnAt(t);
        eye.style.setProperty(
          '--clear',
          String(1 - Math.cos((turn * Math.PI) / 2) ** 2),
        );
        // 中央で少し静止。手で動かした比較線は、比較を離れるまで保持する。
        const comparing = t >= 11.68 && t <= 12.45;
        if (!comparing && atComparison) {
          split.style.removeProperty('--manual');
          delete split.dataset.mode;
        }
        atComparison = comparing;
        if (comparing && !split.style.getPropertyValue('--manual')) {
          const x =
            50 + 46 * (1 - span(t, 11.82, 11.94) - span(t, 12.08, 12.22));
          slider.value = String(Math.round(x));
          split.dataset.mode = 'split';
          split.style.setProperty('--wipe', x + '%');
        }
        split.style.setProperty('--flash', String(1 - span(t, 11.68, 11.84)));
        // V2 の全面比較は黒に落としてから明るい部屋へ切り替える。
        split.style.setProperty('--dark', String(span(t, 12.26, 12.4)));
        canvas.style.opacity = String(1 - pulse(t, 12.34, 12.4, 12.45, 12.72));

        const s = shotAt(t);
        const bright = span(t, 12.42, 12.72) * (1 - 0.94 * glowing);
        const mobile = w / h <= 1.1;
        const yaw = s.yaw * RAD + dx;
        const tilt = T.MathUtils.clamp(s.tilt * RAD + dy, -1.3, 1.45);
        rig.rotation.y = yaw;

        /** フィルターと AR400 の間隔 */
        const lift = last8 ? 95 * (1 - attach) + 60 * explode : 0;
        // 120 Blender frames per screen at 60 fps. Scrub the NLA clips in seconds.
        const assemblyTime =
          t < 9.98
            ? 2 * t
            : t < 12.43
              ? 2 * SNAP_AT + pull * 0.1 + (pull === 1 ? since : 0)
              : 2 * t;
        const partTime = last8 ? 2 * (5.6 + 0.38 * explode) : 2 * t;
        for (const { action, assembly } of moves)
          action.time = assembly ? assemblyTime : partTime;
        mixer.update(0);
        if (last8) filter.position.z = lift;
        body.visible = t >= chapters[5];

        const flash = Math.max(pulse(t, 11.2, 11.36, 12.2, 12.3), glowing);
        tube.visible = halo.visible = flash > 0.004;
        tube.material.color.setRGB(1.6 * flash, 1.5 * flash, 1.34 * flash);
        halo.material.uniforms.power.value =
          flash * span(Math.cos(yaw) * Math.cos(tilt), 0, 0.6);
        spill.intensity = 5200 * flash;
        spill.position.z = body.position.z + 60;

        aim
          .set(s.x, s.y, s.z + (last8 ? (lift - 95) * 0.45 + explode * 34 : 0))
          .applyQuaternion(rig.quaternion);
        camera.position
          .set(0, Math.sin(tilt), Math.cos(tilt))
          .multiplyScalar(s.distance)
          .add(aim);
        camera.lookAt(aim);
        const tall = s.height + 100 * explode;
        const layers = pulse(t, 5.7, 5.95, 6.52, 6.88);
        const wide = s.width + 130 * explode + (mobile ? 32 * layers : 0);
        const hero =
          1 - span(t, 0.95, 1.35) + pulse(t, 10.65, 11.2, 12.42, 12.44);
        const reserve = 70 + (h <= 600 ? 52 : w <= 960 ? 62 : 72);
        const normalHeight = mobile
          ? Math.max(tall * 1.5, (wide * h) / w)
          : Math.max(
              (tall * h) / (h - HEADER * 0.7),
              (wide * 1.35 * h) / w,
              (hero * 200 * h) / Math.max(1, h - reserve),
              // 名札の高さも確保し、小さい横画面で5層の下端が操作帯に隠れないようにする。
              (layers * 202 * h) / Math.max(1, h - reserve - 63),
            );
        // 押し出したフィルターと筐体の中心が画面の中央に来るように補正。
        const height = area
          ? Math.max(
              normalHeight,
              ((260 + 110 * explode + (free ? 95 : 0)) * h) / area.height,
              ((331 + 138 * explode + (free ? 80 : 0)) * h) / area.width,
            )
          : normalHeight;
        const right = area
          ? (area.x - w / 2) / h + (55 * Math.sin(yaw)) / height
          : mobile
            ? 0
            : s.right;
        // 小さい画面でもリングの上端と5層の名札をヘッダーの下に収める。
        const center = area
          ? area.y
          : mobile
            ? Math.max(0.35 * h, HEADER + 14 + Math.min(0.31 * h, 0.48 * w))
            : (0.5 - s.up) * h + HEADER * 0.35 * (1 - hero);

        const reserved = HEADER + 10 + (h < 520 ? 55 : 74) + (92 * h) / height;
        const roomForLabels = Math.max(0, reserved - center) * layers;
        const up = 0.5 - (center + roomForLabels) / h;
        camera.aspect = w / h;
        camera.fov = (2 * Math.atan(height / 2 / s.distance)) / RAD;
        camera.near = Math.max(5, s.distance * 0.2);
        camera.far = s.distance + 3000;
        camera.setViewOffset(w, h, -right * h, up * h, w, h);
        camera.updateMatrixWorld();
        scene.updateMatrixWorld();
        halo.position.set(0, 0, 4).applyMatrix4(body.matrixWorld);
        // 自由回転でもにじみは発光面に沿わせ、背面には描かない。
        halo.quaternion.copy(rig.quaternion);

        const seen = pulse(t, 1.3, 1.6, 3.05, 3.3);
        photo.visible = seen > 0;
        photoUniforms.power.value = seen;
        photoUniforms.toFilter.value.copy(filter.matrixWorld).invert();
        light.update(t);

        const fade = span(intro, 0, 1);
        const level = mix(s.back, 0.35, glowing * Number(last8));
        backdrop.material.uniforms.level.value = level;
        backdrop.material.uniforms.center.value.set(
          0.5 + (right * h) / w,
          0.5 + up,
        );
        backdrop.material.uniforms.aspect.value = w / h;
        for (const { l, power } of rims)
          l.intensity = s.rim * power * 2.2 * fade;
        fill.intensity = s.fill * 2.4 * fade * mix(1, 0.15, glowing);
        /** 最初は光の帯が面を流れて、輪が浮かび上がる */
        finish.sheen(yaw, filter.position.z, camera.position, {
          ...s,
          sheen: s.sheen * fade * mix(1, 0.2, flash),
          side: s.side + (1 - span(intro, 0, 1)) * -260,
        });
        finish.set({
          room: bright,
          body: t >= 12.42 ? mix(0.16, 1, bright) : mix(0.14, 1, flash),
          film: mix(
            mix(
              mix(0.72 - 0.23 * span(t, 9.6, 10.8), 0.24, bright),
              0.36,
              seen,
            ),
            0.16,
            flash,
          ),
          glass: mix(s.glass, 0.02, flash),
          section: pulse(t, 6.48, 6.88, 7.35, 7.72),
          mounted: span(t, 9.98, 10.85) * (1 - span(t, 11.05, 11.34)),
          separated: Math.max(pulse(t, 5.6, 5.98, 7.72, 8.05), explode),
          detail: pulse(t, 8.1, 8.4, 9.6, 9.95),
        });
        floor.visible = bright > 0;
        floor.material.uniforms.power.value = 0.6 * bright;

        for (const { el, part, at, range } of labels) {
          const a = pulse(
            t,
            range[0] - 0.08,
            range[0],
            range[1],
            range[1] + 0.08,
          );
          el.style.opacity = String(a);
          el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
          if (a <= 0) continue;
          point.set(...at);
          const anchor = part && anchorsZ.get(part);
          if (anchor) point.z += anchor.object.position.z - anchor.z;
          point.applyMatrix4(filter.matrixWorld).project(camera);
          const x = ((point.x + 1) * w) / 2;
          const y = ((1 - point.y) * h) / 2;
          el.style.transform = `translate(clamp(8px, calc(${x.toFixed(1)}px - 50%), calc(100vw - 100% - 8px)), ${y.toFixed(1)}px)`;
          if (el.dataset.label === 'plate')
            el.dataset.turn = turn > 0.01 ? String(Math.round(turn * 90)) : '';
        }

        const ratio = Math.min(w < 768 ? 1.5 : 1.75, devicePixelRatio);
        if (
          canvas.width !== Math.floor(w * ratio) ||
          canvas.height !== Math.floor(h * ratio)
        ) {
          renderer.setPixelRatio(ratio);
          renderer.setSize(w, h, false);
        }
        const layersVisible = t > 5.6 && t < 8.05;
        const refract = layersVisible
          ? 1
          : body.visible
            ? 1 - span(flash, 0.35, 0.96)
            : 0;
        if (refract) {
          // Keep the warmup target at 1×1 until the first actual capture.
          target.setSize(canvas.width, canvas.height);
          finish.capture(true);
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          finish.capture(false);
        }
        finish.screen(canvas.width, canvas.height, refract);
        renderer.render(scene, camera);
      };
      /** 途中で初めて出る部品で画面が止まらないよう、描画の準備を先に済ませる */
      camera.position.set(0, 0, 1150);
      await renderer.compileAsync(scene, camera);

      if (closed) return;
      startTime = last = performance.now();
      onStatus('');
      draw(last);
    })
    .catch(() => {
      if (!closed) onStatus('3Dモデルを読み込めませんでした');
    });
  return () => {
    closed = true;
    events.abort();
    cancelAnimationFrame(frame);
    release();
  };
}
