import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// node scripts/fix-ar400.mjs <Blender export folder> <texture folder> <output GLB>
const [, , work, textures, target] = process.argv;
const read = (file) => fs.readFileSync(path.join(work, file));
const raw = read('raw.glb'),
  size = raw.readUInt32LE(12);
const j = JSON.parse(raw.subarray(20, 20 + size));
const pad = (b, n = 0) =>
  Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, n)]);
const chunks = [pad(raw.subarray(28 + size))];
let length = chunks[0].length;
function view(bytes) {
  const index =
    j.bufferViews.push({
      buffer: 0,
      byteOffset: length,
      byteLength: bytes.length,
    }) - 1;
  const b = pad(bytes);
  chunks.push(b);
  length += b.length;
  return index;
}
function floats(a, n) {
  const metadata = n === 1 ? { min: [a[0]], max: [a.at(-1)] } : {};
  return (
    j.accessors.push({
      bufferView: view(Buffer.from(new Float32Array(a).buffer)),
      componentType: 5126,
      count: a.length / n,
      type: n === 1 ? 'SCALAR' : n === 3 ? 'VEC3' : 'VEC4',
      ...metadata,
    }) - 1
  );
}
const roots = j.scenes[j.scene].nodes.slice();
assert.equal(roots.length, 50);
j.scenes[j.scene].nodes = ['Filter', 'AR400'].map(
  (key, i) =>
    j.nodes.push({
      name: 'Rig_' + key + 'Move',
      children: roots.filter(
        (k) => j.nodes[k].name.startsWith('SM_AR400') === Boolean(i),
      ),
    }) - 1,
);
j.animations = Object.entries(JSON.parse(read('clips.json'))).map(
  ([name, rows]) => {
    const node = j.nodes.findIndex((n) => n.name === name);
    assert(node >= 0);
    const samples = rows.filter(
      (v, i) => !i || Math.fround(v[0]) > Math.fround(rows[i - 1][0]),
    );
    const input = floats(
      samples.map((v) => v[0]),
      1,
    );
    const channels = [],
      samplers = [];
    for (const [property, start, count] of [
      ['translation', 1, 3],
      ['rotation', 4, 4],
    ]) {
      if (property === 'rotation' && !name.includes('Screw')) continue;
      const output = floats(
        samples.flatMap((v) => v.slice(start, start + count)),
        count,
      );
      channels.push({
        target: { node, path: property },
        sampler: samplers.length,
      });
      samplers.push({ input, output, interpolation: 'LINEAR' });
    }
    return {
      name: name.replace(/^(SM|Rig)_/, 'AS_') + '_S_N',
      channels,
      samplers,
    };
  },
);
assert.equal(j.animations.length, 31);
j.images = [];
j.textures = [];
j.extensionsUsed = j.extensionsUsed.filter(
  (x) => x !== 'KHR_materials_transmission',
);
for (const extensions of [j.extensionsUsed, j.extensionsRequired])
  extensions.push('EXT_texture_webp');
const maps = {};
for (const key of [
  'Frame_N',
  'Frame_R',
  'Body_N',
  'Body_R',
  'Print_CO',
  'Print_N',
  'Print_ORM',
]) {
  const name = 'T_AR400_' + key;
  let image = sharp(path.join(textures, name + '.png')).removeAlpha();
  if (key.startsWith('Body')) image = image.resize(2048);
  const data = await image
    .webp({
      lossless: key.startsWith('Body'),
      quality: key === 'Frame_N' ? 90 : key.endsWith('_N') ? 94 : 92,
      smartSubsample: true,
      effort: key.startsWith('Body') || key === 'Frame_N' ? 6 : 4,
    })
    .toBuffer();
  const source =
    j.images.push({ name, bufferView: view(data), mimeType: 'image/webp' }) - 1;
  maps[key] =
    j.textures.push({ extensions: { EXT_texture_webp: { source } } }) - 1;
  console.info(name, data.length);
}
for (const m of j.materials) {
  const p = m.pbrMetallicRoughness;
  if (m.extensions?.KHR_materials_transmission) {
    delete m.extensions.KHR_materials_transmission;
    if (!Object.keys(m.extensions).length) delete m.extensions;
  }
  const type = m.name.startsWith('M_Print')
    ? 'Print'
    : m.name === 'M_SPrintedFrame'
      ? 'Frame'
      : /^M_R(Housing|Battery|Latch|Dial)$/.test(m.name)
        ? 'Body'
        : null;
  if (!type) continue;
  const texCoord = type === 'Body' ? 1 : 0;
  for (const mesh of j.meshes)
    for (const prim of mesh.primitives)
      if (j.materials[prim.material] === m)
        assert('TEXCOORD_' + texCoord in prim.attributes);
  m.normalTexture = {
    index: maps[type + '_N'],
    texCoord,
    scale: type === 'Frame' ? 0.42 : 1,
  };
  p.metallicRoughnessTexture = {
    index: maps[type === 'Print' ? 'Print_ORM' : type + '_R'],
    texCoord,
  };
  p.roughnessFactor = 1;
  p.metallicFactor = type === 'Print' ? 1 : 0;
  if (type === 'Print') {
    p.baseColorFactor = [1, 1, 1, 1];
    p.baseColorTexture = { index: maps.Print_CO };
  }
}
j.buffers[0].byteLength = length;
const meta = pad(Buffer.from(JSON.stringify(j)), 32);
const header = (a) => Buffer.from(new Uint32Array(a).buffer);
const glb = Buffer.concat([
  header([0x46546c67, 2, 28 + meta.length + length, meta.length, 0x4e4f534a]),
  meta,
  header([length, 0x004e4942]),
  ...chunks,
]);
fs.writeFileSync(target, glb);
console.info('GLB', glb.length);
