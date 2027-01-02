// Blender から書き出した RC Plane 2 の GLB を作品ページ用に整える。
// node scripts/fix-rc-plane.mjs <書き出したGLB> public/models/rc_plane.glb
import { readFileSync, writeFileSync } from 'node:fs';

const [source, output] = process.argv.slice(2);
const raw = readFileSync(source);
const length = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + length).toString('utf8'));

/** 書き出しで白になる灯火の色を戻し、同じ色をレンズの発光にも使う */
const colors = {
  NavLeft: [1, 0.02, 0.03],
  NavRight: [0.01, 1, 0.22],
  Beacon: [1, 0.02, 0.02],
};
const white = [1, 0.97, 0.92];
const { lights } = gltf.extensions.KHR_lights_punctual;
for (const light of lights)
  light.color = colors[light.name.replace('Source_', '')] ?? white;
const lenses = new Set(lights.map(({ name }) => name.replace('Source_', 'M_')));

/** 透過と塗膜の描画は重いので、色と粗さだけの材質にする */
for (const material of gltf.materials) {
  delete material.extensions;
  if (lenses.has(material.name))
    material.emissiveFactor = colors[material.name.slice(2)] ?? white;
}
const unused = ['KHR_materials_clearcoat', 'KHR_materials_transmission'];
gltf.extensionsUsed = gltf.extensionsUsed.filter(
  (name) => !unused.includes(name),
);

const text = Buffer.from(JSON.stringify(gltf));
const json = Buffer.alloc(Math.ceil(text.length / 4) * 4, 0x20);
text.copy(json);
const head = Buffer.alloc(20);
raw.copy(head, 0, 0, 12);
head.writeUInt32LE(20 + json.length + raw.length - 20 - length, 8);
head.writeUInt32LE(json.length, 12);
head.write('JSON', 16);
writeFileSync(output, Buffer.concat([head, json, raw.subarray(20 + length)]));
