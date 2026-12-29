// RC Plane 2 の GLB を作品ページ用に整える。
// node scripts/fix-rc-plane.mjs <灯火入りの元GLB> public/models/rc_plane.glb
import { readFileSync, writeFileSync } from 'node:fs';

const [source, output] = process.argv.slice(2);
const raw = readFileSync(source);
const length = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + length).toString('utf8'));
const binary = Buffer.from(raw.subarray(28 + length));

/** 水平尾翼は主翼の舵と打ち消し合い、方向舵は左右で逆に振れていたため、回転を反転する */
const reversed =
  /^AS_(AileronH[LR]|HorizontalStabilizer[LR]|VerticalStabilizerR)_S_N$/;
let count = 0;
for (const { name, channels, samplers } of gltf.animations) {
  if (!reversed.test(name)) continue;
  for (const { target, sampler } of channels) {
    if (target.path !== 'rotation') continue;
    const accessor = gltf.accessors[samplers[sampler].output];
    const view = gltf.bufferViews[accessor.bufferView];
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const stride = view.byteStride ?? 16;
    for (let i = 0; i < accessor.count; i++)
      for (let axis = 0; axis < 3; axis++) {
        const at = start + i * stride + axis * 4;
        binary.writeFloatLE(-binary.readFloatLE(at), at);
      }
    delete accessor.min;
    delete accessor.max;
    count++;
  }
}
if (count !== 5) throw new Error('反転する動きが見つかりません: ' + count);

/** ページ側で決めるカメラ・目印・床と、読み込み側が使わない灯火の動きを外す */
gltf.animations = gltf.animations.filter(({ name }) => name !== 'FlightLights');
const moved = new Map();
const nodes = gltf.nodes.filter((node, i) => {
  if (/^(Cam_|IS_|SM_Plane$)/.test(node.name)) return false;
  moved.set(i, moved.size);
  return true;
});
for (const { channels } of gltf.animations)
  for (const { target } of channels) target.node = moved.get(target.node);
gltf.nodes = nodes;
gltf.scenes[0].nodes = nodes.map((_, i) => i);
delete gltf.scenes[0].extras;
delete gltf.cameras;
gltf.extensionsUsed = gltf.extensionsUsed.filter(
  (name) => name !== 'KHR_animation_pointer',
);

let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc(-json.length & 3, ' ')]);
const head = Buffer.alloc(20);
head.write('glTF');
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + json.length + binary.length, 8);
head.writeUInt32LE(json.length, 12);
head.write('JSON', 16);
const chunk = Buffer.alloc(8);
chunk.writeUInt32LE(binary.length);
chunk.write('BIN\0', 4);
writeFileSync(output, Buffer.concat([head, json, chunk, binary]));
console.info(output, nodes.length, 'nodes', count, '件の動きを反転');
