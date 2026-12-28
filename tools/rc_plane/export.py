"""Build the web GLB from the compressed aircraft and the Blender lighting scene."""
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Matrix

src, dst = map(Path, sys.argv[sys.argv.index("--")+1:])
assert src.resolve() != dst.resolve()
raw = src.read_bytes()
length = struct.unpack_from('<I', raw, 12)[0]
g = json.loads(raw[20:20+length])
binary = bytearray(raw[28+length:])
assert len(g["scenes"]) == 1 and len(g['buffers']) == 1
assert not any(n.get('children') for n in g['nodes'])
assert len(g['cameras']) == 42 and g['buffers'][0]['byteLength'] == len(binary)
punctual = 'KHR_lights_punctual'
emission = 'KHR_materials_emissive_strength'
pointer = 'KHR_animation_pointer'
g['extensionsUsed'].extend([emission, pointer])
scene = g['scenes'][0]
s = bpy.context.scene
rig = s.objects['FlightLights']
fps, frames = s.render.fps / s.render.fps_base, rig['Period']
axes = Matrix.Rotation(-math.pi/2, 4, 'X')


def transform(obj):
    t, q, scale = (axes @ obj.matrix_world).decompose()
    return dict(name=obj.name, translation=list(t), rotation=[q.x, q.y, q.z, q.w], scale=list(scale))


def accessor(values, kind='SCALAR', fmt='f'):
    dim = 3 if kind == 'VEC3' else 1
    while len(binary) % 4:
        binary.append(0)
    data = struct.pack('<' + fmt * len(values), *values)
    view = dict(buffer=0, byteOffset=len(binary), byteLength=len(data))
    binary.extend(data)
    a = dict(bufferView=len(g['bufferViews']), componentType=5126 if fmt=='f' else 5123,
             count=len(values)//dim, type=kind,
             min=[min(values[i::dim]) for i in range(dim)],
             max=[max(values[i::dim]) for i in range(dim)])
    g['bufferViews'].append(view)
    g['accessors'].append(a)
    return len(g['accessors']) - 1


# Keep all original Draco meshes, texture bytes and action targets intact.
nodes = []
remap = {}
for i, n in enumerate(g['nodes']):
    if n['name'].startswith(('Cam_', 'Lit_')):
        continue
    remap[i] = len(nodes)
    nodes.append(n)
for animation in g['animations']:
    for channel in animation['channels']:
        t = channel['target']
        t['node'] = remap[t['node']]
g['nodes'] = nodes
g['cameras'] = []
for cam in sorted((o for o in s.objects if o.type == 'CAMERA'), key=lambda c:c.name):
    c = cam.data
    ratio = s.render.resolution_x / s.render.resolution_y
    perspective = dict(yfov=2*math.atan(c.sensor_width/(2*c.lens*ratio)),
                       aspectRatio=ratio, znear=c.clip_start, zfar=c.clip_end)
    nodes.append(dict(**transform(cam), camera=len(g['cameras'])))
    g['cameras'].append(dict(name=cam.name, type='perspective', perspective=perspective))
assert len(g['cameras']) == 7

# Bake the native constant keys once. Three.js uses the same samples as the
# glTF pointer channels since the stock loader skips non-transform tracks.
tracks = dict(Beacon=[], Strobe=[])
for f in range(frames+1):
    s.frame_set(f)
    for name, track in tracks.items():
        track.append(float(rig[name]))
assert all(t[0] == t[-1] for t in tracks.values())
scene.setdefault('extras', {})['flightLights'] = dict(fps=fps, frames=frames,
    tracks={name:v[:-1] for name,v in tracks.items()})
clip = dict(name='FlightLights', samplers=[], channels=[])
times = accessor([i/fps for i in range(frames+1)])


def animate(path, group, peak):
    target = dict(path='pointer', extensions={pointer:dict(pointer=path)})
    clip['channels'].append(dict(sampler=len(clip['samplers']), target=target))
    output = accessor([x*peak for x in tracks[group]])
    clip['samplers'].append(dict(input=times, output=output, interpolation='STEP'))


lights = g['extensions'][punctual]['lights'] = []
for o in sorted((o for o in s.objects if o.type == 'LIGHT' and 'lens' in o),key=lambda o:o.name):
    lens = s.objects[o['lens']]
    group = o['group']
    color = list(o.data.color)
    peak = o['emission']
    on = tracks[group][0] if group in tracks else float(rig[group])
    material = dict(name=lens.active_material.name, emissiveFactor=color,
        pbrMetallicRoughness=dict(baseColorFactor=[.19,.24,.28,1], metallicFactor=.25, roughnessFactor=.16),
        extensions={emission:dict(emissiveStrength=peak*on)})
    mi = len(g['materials'])
    g['materials'].append(material)
    old = next((n for n in nodes if n['name']==lens.name), None)
    if old:
        g['meshes'][old['mesh']]['primitives'][0]['material'] = mi
    else:
        # Add the four 5 mm LEDs using Blender local coordinates and a Y-up node transform.
        mesh = lens.data
        mesh.calc_loop_triangles()
        pos = accessor([x for v in mesh.vertices for x in v.co], 'VEC3')
        normal = accessor([x for v in mesh.vertices for x in v.normal], 'VEC3')
        inds = accessor([i for t in mesh.loop_triangles for i in t.vertices], fmt='H')
        primitive = dict(attributes=dict(POSITION=pos,NORMAL=normal), indices=inds, material=mi)
        nodes.append(dict(**transform(lens), mesh=len(g['meshes'])))
        g['meshes'].append(dict(name=lens.name, primitives=[primitive]))
    index = len(lights)
    spot = o.data.type == 'SPOT'
    intensity = o['peakWatts']/(4*math.pi)
    light = dict(name=o.data.name, type='spot' if spot else 'point', color=color,
                 intensity=on*intensity, range=dict(Beacon=.34, Strobe=.13, Navigation=.055, Landing=1.8)[group])
    if spot:
        a = o.data.spot_size / 2
        light['spot'] = dict(innerConeAngle=a*(1-o.data.spot_blend),outerConeAngle=a)
    lights.append(light)
    extra = dict(group=group, lens=lens.name, intensity=intensity, emission=peak)
    if 'bearing' in o:
        extra['bearing'] = o['bearing']
    nodes.append(dict(**transform(o), extensions={punctual:dict(light=index)}, extras=dict(flightLamp=extra)))
    if group in tracks:
        animate(f'/extensions/{punctual}/lights/{index}/intensity',group,intensity)
        animate(f'/materials/{mi}/extensions/{emission}/emissiveStrength',group,peak)
assert len(lights) == 8
g['animations'].append(clip)
scene['nodes'] = list(range(len(nodes)))
while len(binary)%4:
    binary.append(0)
g['buffers'][0]['byteLength'] = len(binary)
g['asset']['generator'] = 'RC Plane / Blender ' + bpy.app.version_string + ' + original Draco mesh'
meta = json.dumps(g, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf8')
meta += b' ' * (-len(meta)%4)
header = struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(binary), len(meta), b'JSON')
dst.write_bytes(header + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
print('GLB',dst,len(nodes),'nodes',len(g['animations']),'animations',len(meta)+len(binary)+28,'bytes')
