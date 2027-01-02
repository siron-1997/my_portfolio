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
import { backdrop, glow, ground, softboxes } from './materials';
import {
  arrows,
  chapters,
  flightAt,
  holds,
  labels,
  LENGTH,
  mix,
  pulse,
  shotAt,
  span,
} from './timeline';

/** AR400 のページと同じ階調。先に読み込まれていれば置き換えは済んでいる */
T.ShaderChunk.tonemapping_pars_fragment =
  T.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      vec3 c = pow(max(AgXToneMapping(color), 0.), vec3(1.32));
      return max(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.25), 0.);
    }`,
  );
const HEADER = 60;
const RAD = Math.PI / 180;
/** 85mm 相当の画角 */
const FOV = 13.6;
const REACH = 1 / (2 * Math.tan((FOV * RAD) / 2));
/** 機体が傾くときの中心 */
const PIVOT = new T.Vector3(0, 0.19, -0.1);
/** 脚の動きのうち、たたみ終わるまでの秒数 */
const FOLD_TIME = 1.25;
/** 車輪で立ったときの機首上げ（度） */
const STANCE = 1.72;
/** 面光源を映す材質 */
const LIT = ['M_Skin', 'M_Inner', 'M_Duct', 'M_Mouth_White', 'M_Mouth_Red'];
/** 中身を見せるときに透かす外側の材質 */
const SHELL = ['M_Skin', 'M_Inner'];
/** 閉じた機体では見えない中身の材質 */
const INSIDE = ['M_Inner', 'M_Battery', 'M_Board', 'M_Servo', 'M_Fan'];

type Lamp = {
  group: 'Navigation' | 'Beacon' | 'Strobe' | 'Landing';
  lens: string;
};

/** 動きのデータから、舵の回転軸といちばん大きく動いたときの角度を取り出す */
function hinge(clips: T.AnimationClip[], motion: string, name: string) {
  const track = clips
    .find((clip) => clip.name === motion)
    ?.tracks.find((item) => item.name === `${name}.quaternion`);
  if (!track) throw new Error(`${name} の動きがありません`);
  const at = Math.round(track.times.length / 4) * 4;
  const [x, y, z, w] = track.values.slice(at, at + 4);
  const sign = w < 0 ? -1 : 1;
  const axis = new T.Vector3(x, y, z).multiplyScalar(sign);
  const angle = 2 * Math.asin(Math.min(1, axis.length()));
  return { axis: axis.normalize(), angle };
}

export function start(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  input: TourInput,
  onChapter: (n: number) => void,
  onStatus: (s: string) => void,
  onProgress: (event: ProgressEvent) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.CustomToneMapping;
  renderer.toneMappingExposure = 1.5;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(FOV, 1, 0.3, 40);
  camera.rotation.order = 'YXZ';
  const trash: { dispose(): void }[] = [renderer];
  const pmrem = new T.PMREMGenerator(renderer);
  const roomScene = new RoomEnvironment();
  const environment = pmrem.fromScene(roomScene);
  roomScene.dispose();
  pmrem.dispose();
  trash.push(environment);

  /** 真上から写した機体の形。床の影に使う */
  const shade = new T.WebGLRenderTarget(512, 512);
  const above = new T.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, 0.1, 6);
  above.position.set(0, 4, -0.05);
  above.rotation.x = -Math.PI / 2;
  above.layers.set(1);
  above.updateMatrixWorld();
  const black = new T.MeshBasicMaterial({ toneMapped: false });
  trash.push(shade, black);

  const behind = backdrop();
  const floor = ground(shade.texture);
  floor.renderOrder = -5;
  scene.add(behind, floor);
  trash.push(behind.geometry, behind.material, floor.geometry, floor.material);

  const suns = [0, 1, 2].map(() => {
    const light = new T.DirectionalLight(0xdbe8ff, 0);
    light.target.position.copy(PIVOT);
    scene.add(light, light.target);
    return light;
  });
  const boxes = softboxes();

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
    dx -= x * 0.5;
    dy = T.MathUtils.clamp(dy + y * 0.35, -70, 65);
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

  const draco = new DRACOLoader().setDecoderPath('/draco/');
  trash.push(draco);
  const release = () => {
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        for (const value of Object.values(m))
          if (value instanceof T.Texture) value.dispose();
        m.dispose();
      }
    });
    for (const item of trash.reverse()) item.dispose();
  };

  new GLTFLoader()
    .setDRACOLoader(draco)
    .loadAsync('/models/rc_plane.glb', onProgress)
    .then(async ({ scene: model, animations }) => {
      if (closed) return;
      const plane = new T.Group();
      plane.rotation.order = 'YXZ';
      model.position.copy(PIVOT).negate();
      plane.add(model);
      scene.add(plane);
      const skins = new Set<T.MeshStandardMaterial>();
      const ghost = { value: 0 };
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.layers.enable(1);
        o.material.side = T.FrontSide;
        o.material.envMap = environment.texture;
        skins.add(o.material);
      });
      for (const material of skins)
        if (LIT.includes(material.name))
          boxes.apply(
            material,
            SHELL.includes(material.name) ? ghost : undefined,
          );
      const part = (name: string) => {
        const found = model.getObjectByName(name);
        if (!found) throw new Error(`${name} がありません`);
        return found;
      };

      /** L が機体の左。正面から見ると右側にある */
      const surfaces = (
        [
          ['SM_AileronL', 'AS_Roll', '', ''],
          ['SM_AileronR', 'AS_Roll', '', ''],
          ['SM_TailplaneL', 'AS_Roll', 'AS_Pitch', ''],
          ['SM_TailplaneR', 'AS_Roll', 'AS_Pitch', ''],
          ['SM_FinL', '', '', 'AS_Yaw'],
          ['SM_FinR', '', '', 'AS_Yaw'],
        ] as const
      ).map(([name, ...clips]) => ({
        object: part(name),
        moves: clips.map((clip) => clip && hinge(animations, clip, name)),
      }));
      /** 脚と扉、2つをつなぐ棒。棒は両端が動くので、位置も変わる */
      const gear = animations.find(({ name }) => name === 'AS_Gear');
      if (!gear) throw new Error('脚の動きがありません');
      const gears = gear.tracks.map((track) => {
        const [name, kind] = track.name.split('.');
        const Curve =
          kind === 'quaternion'
            ? T.QuaternionLinearInterpolant
            : T.LinearInterpolant;
        return {
          object: part(name),
          kind,
          curve: new Curve(track.times, track.values, track.getValueSize()),
        };
      });
      /** 分解したときに離れる向きと距離。親に付いた部品は親からの差になっている */
      const pieces: { object: T.Object3D; rest: T.Vector3; away: T.Vector3 }[] =
        [];
      const inside: T.Object3D[] = [];
      model.traverse((object) => {
        const { explode } = object.userData as {
          explode?: [number, number, number];
        };
        if (explode)
          pieces.push({
            object,
            rest: object.position.clone(),
            away: new T.Vector3(...explode),
          });
        if (
          object instanceof T.Mesh &&
          !object.children.length &&
          INSIDE.includes(object.material.name)
        )
          inside.push(object);
      });
      const mouth = ['White', 'Red', 'Dark'].map(
        (name) =>
          part(`SM_Mouth_${name}`) as T.Mesh<
            T.BufferGeometry,
            T.MeshStandardMaterial
          >,
      );
      for (const { material } of mouth) material.transparent = true;

      const lamps = model.children
        .filter((o) => o.name.startsWith('Lit_'))
        .map((object) => {
          const info = object.userData.flightLamp as Lamp;
          const source = object as T.PointLight;
          const lens = part(info.lens) as T.Mesh<
            T.BufferGeometry,
            T.MeshStandardMaterial
          >;
          const halo = glow(source.color.clone());
          halo.position.copy(object.position);
          model.add(halo);
          /** 機体を照らすのは点滅する灯りだけ。床を照らす着陸灯は床の側で描く */
          const real = info.group === 'Strobe' || info.group === 'Beacon';
          let light: T.PointLight | undefined;
          if (real) {
            light = new T.PointLight(source.color, 0, 0.9, 2);
            light.position.copy(object.position);
            light.position.y += 0.03;
            model.add(light);
          }
          model.remove(object);
          return { info, lens, halo, light, level: 0 };
        });

      const shell = [...skins].filter(({ name }) => SHELL.includes(name));
      /** 透かす間だけ半透明にする。ふだんは奥の面を描かずに済む */
      const see = (through: boolean) => {
        for (const material of shell) {
          if (material.transparent === through) continue;
          material.transparent = through;
          material.depthWrite = !through;
          material.needsUpdate = true;
        }
      };

      const find = <E extends Element>(q: string) => [
        ...root.querySelectorAll<E>(q),
      ];
      const copies = find<HTMLElement>('[data-from]').map((el) => ({
        el,
        from: Number(el.dataset.from),
        to: Number(el.dataset.to),
      }));
      const [title] = find<HTMLElement>('[data-title]');
      const texts = find<HTMLElement>('[data-label]');
      const lines = find<SVGPolylineElement>('[data-arrow]');
      const point = new T.Vector3();
      const spin = new T.Quaternion();
      const inverse = new T.Quaternion();
      const toLamp = new T.Vector3();
      let startTime = performance.now();
      let last = startTime;
      let scroll = -1;
      let lastChapter = -1;
      let lastSeek = input.seek;
      /** 最後の場面の操作。舵が先に動き、機体が遅れて付いてくる */
      const hand = {
        fold: 0,
        roll: 0,
        pitch: 0,
        yaw: 0,
        night: 0,
        parts: 0,
        mouth: 0,
        lift: 0,
        spin: 0,
      };
      const lean = { bank: 0, nose: 0, head: 0 };
      let swing = 0;

      const draw = (now: number) => {
        frame = requestAnimationFrame(draw);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const rect = root.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= h) return;
        const footer = footerOffset(root, h, rect.bottom);
        const goal = T.MathUtils.clamp(
          (-rect.top / (rect.height - h)) * LENGTH,
          0,
          LENGTH,
        );
        const reduced = motion.matches;
        if (lastSeek !== input.seek) {
          lastSeek = input.seek;
          scroll = goal;
          if (goal < 0.01) startTime = now;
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
        const end = chapter === chapters.length - 1;
        const [fold, roll, pitch, yaw, night, parts, teeth, turn] =
          input.buttons.map((on) => end && on);
        free = turn;
        if (!free) {
          drag = false;
          dx = ease(dx, 0, 8);
          dy = ease(dy, 0, 8);
        }
        const moving = roll || pitch || yaw;
        swing = moving && !reduced ? swing + dt * 1.5 : 0;
        const wave = reduced ? 1 : Math.sin(swing);
        hand.fold = ease(hand.fold, Number(fold), 4);
        hand.roll = ease(hand.roll, Number(roll) * wave, 9);
        hand.pitch = ease(hand.pitch, Number(pitch) * wave, 9);
        hand.yaw = ease(hand.yaw, Number(yaw) * wave, 9);
        hand.night = ease(hand.night, Number(night), 6);
        hand.parts = ease(hand.parts, Number(parts), 3);
        hand.mouth = ease(hand.mouth, Number(teeth), 6);
        hand.lift = ease(hand.lift, Number(fold || parts || moving), 4);
        hand.spin = ease(hand.spin, Number(turn), 4);
        lean.bank = ease(lean.bank, 22 * hand.roll, 2.6);
        lean.nose = ease(lean.nose, 12 * hand.pitch, 2.6);
        lean.head = ease(lean.head, 12 * hand.yaw, 2.6);

        const intro = reduced ? 5 : (now - startTime) / 1000;
        const s = shotAt(t);
        const strobe = Math.max(s.strobe, hand.night);
        const beacon = Math.max(s.beacon, hand.night);
        /** 1秒に1回の閃光と、1.5秒に1回の赤い点滅 */
        const flash = reduced ? 1 : Math.exp(-7 * ((now / 1000) % 1));
        const blink = reduced ? 1 : pulse((now / 1500) % 1, 0, 0.12, 0.2, 0.55);
        const area = end ? productFrame(root, w, h, footer) : null;
        const state = [
          area?.height,
          area?.width,
          t,
          w,
          h,
          footer,
          dx,
          dy,
          Math.min(intro, 4),
          ...Object.values(hand),
          ...Object.values(lean),
          strobe && flash,
          beacon && blink,
          devicePixelRatio,
        ].join();
        if (state === old) return;
        old = state;
        progress(input, chapters, chapter, t);

        /** 灯りだけの暗闇から始まり、光の帯が機体をなでて題名が出る */
        const awake = span(intro, 0.1, 0.7);
        const shown = Math.max(span(intro, 1.1, 2.7), span(t, 0.05, 0.5));
        title.style.opacity = String(
          Math.max(span(intro, 1.9, 2.8), span(t, 0.1, 0.4)),
        );
        for (const { el, from, to } of copies) {
          const a = pulse(t, from - 0.07, from, to, to + 0.07);
          el.style.opacity = String(a);
          el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
        }

        const flight = flightAt(t);
        const folded = Math.max(flight.fold, hand.fold);
        const apart = Math.max(flight.parts, hand.parts);
        const shut = apart < 0.001 && folded > 0.999 && !flight.ghost;
        ghost.value = flight.ghost;
        see(flight.ghost > 0);
        for (const object of inside) object.visible = !shut;
        for (const { object, rest } of pieces) object.position.copy(rest);
        for (const { object, kind, curve } of gears) {
          const value = curve.evaluate(folded * FOLD_TIME);
          if (kind === 'quaternion') object.quaternion.fromArray(value);
          else if (kind === 'position') object.position.fromArray(value);
        }
        if (apart)
          for (const { object, away } of pieces)
            object.position.addScaledVector(away, apart);
        for (const mesh of mouth) {
          mesh.visible = hand.mouth > 0.004;
          mesh.material.opacity = hand.mouth;
        }
        const inputs = [
          flight.roll + hand.roll,
          flight.pitch + hand.pitch,
          flight.yaw + hand.yaw,
        ];
        for (const { object, moves } of surfaces) {
          object.quaternion.identity();
          moves.forEach((move, i) => {
            if (!move || !inputs[i]) return;
            spin.setFromAxisAngle(move.axis, move.angle * inputs[i]);
            object.quaternion.premultiply(spin);
          });
        }
        const lift = flight.lift + 0.34 * hand.lift;
        plane.position.copy(PIVOT);
        plane.position.y += lift;
        /** 床に立つ間だけ、車輪の高さの差のぶん機首を上げる */
        const stance = STANCE * (1 - folded) * (1 - span(lift, 0, 0.12));
        plane.rotation.set(
          -(flight.nose + lean.nose + stance) * RAD,
          (flight.head + lean.head) * RAD,
          -(flight.bank + lean.bank) * RAD,
        );

        const mobile = w / h <= 1.1;
        const az = s.az + dx;
        const el = T.MathUtils.clamp(s.el + dy, -70, 90);
        /** 自由に回すときは、真横を向いても機首が切れないところまで引く */
        const normalHeight =
          (mobile ? (s.narrow * h) / w : s.wide / Math.min(w / h, 16 / 9)) *
          (1 + 0.16 * hand.spin + 0.34 * hand.parts);
        const trim = mobile ? 0 : Math.max(0, Math.min(1, (600 - h) / 280));
        const rollView = pulse(t, 7.5, 7.95, 8.34, 8.64);
        // 翼幅の矢印と旋回時の両翼を、固定ヘッダーと操作帯の間に収める。
        const measured = pulse(t, 1.5, 1.88, 2.3, 2.65);
        const banked = pulse(t, 8.34, 8.68, 9, 9.36);
        const fit = mobile ? 0 : measured + banked;
        const height = area
          ? Math.max(
              normalHeight,
              ((1.48 + 0.14 * hand.spin + 0.8 * hand.parts) * h) / area.width,
              ((0.82 +
                0.82 * hand.spin +
                0.42 * hand.parts +
                (0.4 * Math.abs(lean.bank)) / 22) *
                h) /
                area.height,
            )
          : normalHeight *
            (1 +
              trim * (0.1 + 0.28 * rollView) +
              fit * (0.085 + 0.24 * trim) +
              (mobile ? 0 : 0.055 * banked));
        const distance = height * REACH;
        camera.rotation.set(-el * RAD, az * RAD, 0);
        camera.position.set(0, 0, distance).applyEuler(camera.rotation);
        camera.position.x += s.x;
        camera.position.y += s.y + 0.22 * hand.lift;
        camera.position.z += s.z;
        const right = area ? area.x / w - 0.5 : mobile ? 0 : s.right;
        const up = area
          ? 0.5 - area.y / h
          : mobile
            ? 0.15
            : (-HEADER * 0.35 +
                trim * (14 + 10 * rollView) +
                fit * (1 - trim) * 22 +
                banked * 0.04 * h) /
              h;
        camera.aspect = w / h;
        camera.near = Math.max(0.2, distance - 5.5);
        camera.far = distance + 9;
        camera.setViewOffset(w, h, -right * w, up * h, w, h);
        scene.updateMatrixWorld();
        camera.updateMatrixWorld();

        const dim = 1 - 0.93 * hand.night;
        const level = shown * dim;
        /** 夜は、白い閃光の瞬間だけ機体の面が見える */
        boxes.set(
          { ...s, rim: s.rim * mix(1, 0.35 + 2.6 * flash, s.strobe) },
          az,
          level,
          reduced ? 1 : span(intro, 1.1, 3.2),
        );
        const sun = (i: number, side: number, high: number, power: number) => {
          const a = (az + side) * RAD;
          suns[i].position
            .set(Math.sin(a), Math.tan(high * RAD), Math.cos(a))
            .multiplyScalar(3)
            .add(PIVOT);
          suns[i].intensity = power * level;
        };
        sun(0, 140, 20, s.rim * 1.6);
        sun(1, -140, 22, s.rim * 1.6);
        sun(2, -50, 38, 0.35 * s.top + 1.6 * s.key + 0.3 * s.under);
        for (const material of skins)
          material.envMapIntensity =
            (0.05 * Math.min(1, s.rim) + 0.3 * s.room) * level;

        const facing = az - (flight.head + lean.head);
        for (const lamp of lamps) {
          const { info, lens, halo, light } = lamp;
          let on = 0;
          if (info.group === 'Navigation') on = s.nav;
          else if (info.group === 'Landing') on = s.landing;
          else if (info.group === 'Strobe') on = strobe * flash;
          else on = beacon * blink;
          if (hand.night && info.group === 'Navigation') on = 1;
          if (info.lens === 'SM_Tail') {
            /** 尾灯は後ろから見たときだけ。翼端灯は前後どちらからも見せる */
            const off = Math.abs((((facing % 360) + 360) % 360) - 180);
            on *= 1 - span(off, 70, 79);
          }
          if (info.group === 'Landing') {
            /** 着陸灯は前から見たときだけまぶしい */
            halo.getWorldPosition(point);
            toLamp.copy(camera.position).sub(point).normalize();
            toLamp.applyQuaternion(inverse.copy(plane.quaternion).invert());
            on *= span(toLamp.z, 0.1, 0.75);
          }
          on *= awake * (1 - apart) * (1 - flight.ghost);
          lens.material.emissiveIntensity = Math.min(on, 1) * 4;
          halo.visible = on > 0.004;
          halo.material.uniforms.power.value = on;
          halo.material.uniforms.size.value =
            height *
            (mobile ? 0.6 : 1) *
            { Navigation: 0.075, Beacon: 0.085, Strobe: 0.15, Landing: 0.16 }[
              info.group
            ];
          if (light)
            light.intensity = on * (info.group === 'Strobe' ? 0.35 : 0.035);
        }

        behind.material.uniforms.level.value = s.back * level;
        behind.material.uniforms.center.value.set(0.5 + right, 0.5 + up);
        behind.material.uniforms.aspect.value = w / h;

        floor.visible = s.floor > 0.002;
        if (floor.visible) {
          const u = floor.material.uniforms;
          u.power.value = s.floor;
          u.room.value = s.room * dim;
          u.beam.value = s.landing;
          u.lift.value = lift;
          scene.overrideMaterial = black;
          renderer.setRenderTarget(shade);
          renderer.clear();
          renderer.render(scene, above);
          renderer.setRenderTarget(null);
          scene.overrideMaterial = null;
        }

        const project = (at: readonly [number, number, number]) => {
          point.set(...at).project(camera);
          return [((point.x + 1) / 2) * w, ((1 - point.y) / 2) * h];
        };
        lines.forEach((line, i) => {
          const { at, range } = arrows[i];
          const a = pulse(
            t,
            range[0] - 0.06,
            range[0],
            range[1],
            range[1] + 0.06,
          );
          line.style.opacity = String(a);
          if (a > 0)
            line.setAttribute(
              'points',
              at
                .map((p) =>
                  project(p)
                    .map((v) => v.toFixed(1))
                    .join(),
                )
                .join(' '),
            );
        });
        texts.forEach((text, i) => {
          const { at, range } = labels[i];
          const a = pulse(
            t,
            range[0] - 0.06,
            range[0],
            range[1],
            range[1] + 0.06,
          );
          text.style.opacity = String(a);
          text.style.visibility = a > 0.01 ? 'visible' : 'hidden';
          if (a <= 0) return;
          const [x, y] = project(at);
          text.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        });

        const ratio = Math.min(w < 768 ? 1.5 : 1.75, devicePixelRatio);
        if (
          canvas.width !== Math.floor(w * ratio) ||
          canvas.height !== Math.floor(h * ratio)
        ) {
          renderer.setPixelRatio(ratio);
          renderer.setSize(w, h, false);
        }
        renderer.render(scene, camera);
      };
      /** 途中で初めて出る部品で画面が止まらないよう、描画の準備を先に済ませる */
      camera.position.set(0, 0.2, 5);
      see(true);
      await renderer.compileAsync(scene, camera);
      see(false);
      await renderer.compileAsync(scene, camera);
      if (closed) return;
      startTime = last = performance.now();
      onStatus('');
      draw(last);
    })
    .catch(() => {
      if (!closed) onStatus('モデルを読み込めませんでした');
    });
  return () => {
    closed = true;
    events.abort();
    cancelAnimationFrame(frame);
    release();
  };
}
