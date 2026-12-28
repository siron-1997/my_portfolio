"""Build the lighting rig on a copy of the RC_Plane3 scene (Blender 5.1)."""
from pathlib import Path
from math import radians, sin, cos
import sys

import bpy
from mathutils import Vector

s = bpy.context.scene
dest = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if dest.exists() or dest == Path(bpy.data.filepath).resolve():
    raise RuntimeError("Choose a new .blend path")
assert s.render.fps == 30 and s.render.fps_base == 1 and s.frame_start == 0
s.frame_set(0)

# Preserve all seven authored angles. Remove the old viewport reference images.
for cam in [o for o in s.objects if o.type == 'CAMERA']:
    new = {'Cam_Sec1_0': 'Cam_Portal', 'Cam_Sec2_0': 'Cam_Introduction'}.get(
        cam.name, cam.name.replace('Cam_Sec3_', 'Cam_Controls_'))
    cam.name = cam.data.name = new
    if cam.data.animation_data:
        for driver in list(cam.data.animation_data.drivers):
            if driver.data_path.startswith("background_images["):
                cam.data.animation_data.drivers.remove(driver)
    cam.data.background_images.clear()
    cam.data.show_background_images = False
s.camera = s.objects['Cam_Controls_0_NavigationLight']
for image in list(bpy.data.images):
    if image.name.startswith('Cam_BP_') and not image.users:
        bpy.data.images.remove(image)

# Make the preview independent of external paths and the missing studio HDRI.
for mat in bpy.data.materials:
    if mat.node_tree:
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image and not node.image.packed_file:
                node.image.pack()
world = s.world.node_tree
bg = next(n for n in world.nodes if n.type == 'BACKGROUND')
bg.inputs['Color'].default_value = (.24,.30,.45,1)
for node in list(world.nodes):
    if node.type == 'TEX_ENVIRONMENT' and not any(out.is_linked for out in node.outputs):
        world.nodes.remove(node)
key = bpy.data.lights.new('Preview_Softbox', 'AREA')
key.energy, key.size = 32, 1.6
softbox = bpy.data.objects.new('Preview_Softbox', key)
s.collection.objects.link(softbox)
softbox.location = (1.05, .88, 1.4)
softbox.rotation_euler = (Vector((0,0,.17))-softbox.location).to_track_quat('-Z','Y').to_euler()
fill = softbox.copy()
fill.name = 'Preview_Fill'
fill.data = key.copy()
fill.data.energy, fill.data.size = 30, 2.6
fill.data.color = (.69, .82, 1.)
s.collection.objects.link(fill)
fill.location = (-1.2,-.65,1.4)
fill.rotation_euler = (Vector((0,0,.17))-fill.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.lens = 44
rig = bpy.data.objects.new("FlightLights", None)
bpy.data.collections['Light'].objects.link(rig)
rig.empty_display_type = 'PLAIN_AXES'
rig.empty_display_size = .025
rig.location = (0, .119, .29)
rig['Period'] = 90
for key, default in [('Navigation', 1.), ('Landing', 0.), ('Beacon', 0.), ('Strobe', 0.)]:
    rig[key] = default
    rig.id_properties_ui(key).update(min=0., max=1., default=default)
# Cycles repeat from frame 90. Preview 0..89 omits the duplicate endpoint.
for channel, frames in {
    'Beacon': {0:0, 5:.5, 6:1, 9:.5, 10:0, 50:.5, 51:1, 54:.5, 55:0, 90:0},
    'Strobe': {0:1, 1:0, 30:1, 31:0, 60:1, 61:0, 90:1},
}.items():
    for frame, value in frames.items():
        rig[channel] = float(value)
        rig.keyframe_insert(data_path=f'["{channel}"]', frame=frame)
action = rig.animation_data.action
action.name = 'FlightLights_3s'
for strip in action.layers[0].strips:
    for bag in strip.channelbags:
        for curve in bag.fcurves:
            for point in curve.keyframe_points:
                point.interpolation = 'CONSTANT'
            curve.modifiers.new('CYCLES')
s.use_preview_range = True
s.frame_preview_start, s.frame_preview_end = 0, 89
s.render.use_motion_blur = False


def drive(owner, prop, channel, peak):
    d = owner.driver_add(prop).driver
    var = d.variables.new()
    var.name = "level"
    var.type = 'SINGLE_PROP'
    var.targets[0].id = rig
    var.targets[0].data_path = f'["{channel}"]'
    d.expression = f'level * {peak}'


def sector(tree, source, degrees):
    # Use the camera's horizontal bearing about the aircraft, not about each LED.
    # This lets both navigation lights show up in a head-on perspective view.
    nodes, links = tree.nodes, tree.links
    def node(kind, x, y=0):
        n = nodes.new(kind)
        n.location = (x, y)
        return n
    def vec(op, x, a, b=None):
        v = node('ShaderNodeVectorMath', x)
        v.operation = op
        links.new(a, v.inputs[0])
        if b is not None:
            links.new(b, v.inputs[1])
        return v
    geo = node('ShaderNodeNewGeometry', -2100)
    camera = node('ShaderNodeCameraData', -2100, -470)
    ray = vec('SCALE', -1860, geo.outputs['Incoming'])
    links.new(camera.outputs['View Distance'], ray.inputs['Scale'])
    pos = vec('ADD', -1640, ray.outputs[0], geo.outputs['Position'])
    xy = vec('MULTIPLY', -1420, pos.outputs[0])
    xy.inputs[1].default_value = (1, 1, 0)
    unit = vec('NORMALIZE', -1200, xy.outputs[0])
    dot = vec('DOT_PRODUCT', -980, unit.outputs[0])
    a = radians(degrees)
    dot.inputs[1].default_value = (sin(a), -cos(a), 0)
    test = node('ShaderNodeMath', -760)
    test.operation = 'GREATER_THAN'
    links.new(dot.outputs['Value'], test.inputs[0])
    test.inputs[1].default_value = cos(radians(70 if degrees == 180 else 55)) - 0.00001
    blend = node('ShaderNodeMath', -500)
    blend.operation = 'MULTIPLY'
    links.new(test.outputs[0], blend.inputs[0])
    links.new(source, blend.inputs[1])
    return blend.outputs[0]


def led(name, lens_name, existing_light, position, offset, rgb, kind, watts, peak, angle=None):
    if lens_name:
        lens = s.objects[lens_name]
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=.0025, location=position)
        lens = bpy.context.object
        for col in list(lens.users_collection):
            col.objects.unlink(lens)
        bpy.data.collections['Solid'].objects.link(lens)
        lens.name = 'SM_' + name
        for face in lens.data.polygons:
            face.use_smooth = True
    m = bpy.data.materials.new('M_' + name)
    m.use_nodes = True
    lens.data.materials.clear()
    lens.data.materials.append(m)
    tree = m.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (.28, .31, .34, 1)
    shader.inputs['Roughness'].default_value = .19
    shader.inputs['Transmission Weight'].default_value = .65
    shader.inputs['Emission Color'].default_value = (*rgb, 1)
    energy = tree.nodes.new('ShaderNodeValue')
    energy.location = (-720, -330)
    energy.label = kind
    drive(energy.outputs[0], 'default_value', kind, peak)
    strength = energy.outputs[0]
    if angle is not None:
        strength = sector(tree, strength, angle)
    tree.links.new(strength, shader.inputs['Emission Strength'])
    data = bpy.data.lights.new('Source_' + name, 'SPOT' if kind == 'Landing' else 'POINT')
    if existing_light:
        light = s.objects[existing_light]
        light.data = data
    else:
        light = bpy.data.objects.new('Lit_' + name, data)
        bpy.data.collections['Light'].objects.link(light)
    light.name = 'Lit_' + name
    light['lens'] = lens.name
    light['group'] = kind
    light['peakWatts'] = watts
    light['emission'] = peak
    if angle is not None:
        light['bearing'] = angle
    light.location = Vector(position) + Vector(offset)
    data.color = rgb
    data.shadow_soft_size = .002
    if kind == 'Landing':
        light.rotation_euler = Vector((0,-1,-.14)).to_track_quat('-Z','Y').to_euler()
        data.spot_size, data.spot_blend = radians(40), .55
    drive(data, 'energy', kind, watts)


# Blender nose -Y, pilot's left +X. Existing wing mesh names refer to the front view.
white, red, green = (1.,1.,1.), (1.,0.,0.), (0.,1.,((136/255+.055)/1.055)**2.4)
for sign, pilot, old in [(1,'Left','R'),(-1,'Right','L')]:
    led('Nav'+pilot, 'SM_LightGreen'+old, 'Lit_LightGreen'+old,
        (sign*.60535,.35571,.1665), (sign*.00365,.00229,-.0005),
        red if sign == 1 else green, 'Navigation', .008, 5., sign*55)
    led('Strobe'+pilot, 'SM_LightWhite'+old, 'Lit_LightWhite'+old,
        (sign*.58985,.39371,.1645), (sign*.00415,.00229,.0027),
        white,'Strobe', .45, 1000.)
    led('Landing'+pilot, None, None, (sign*.1955,-.108,.184),
        (sign*.002,-.004,0), white, 'Landing', .75, 8.)
# The two original central lenses are ventral. Leave them unpowered.
led('Tail', None, 'Lit_LightRedC', (0,.5103,.195), (0,.004,0), white,'Navigation',.008,5.,180)
led('Beacon', None, 'Lit_LightWhiteAC', (0,.119,.232), (0,0,.005), red,'Beacon',.09,38.)
for o in s.objects:
    if o.type == 'LIGHT' and 'lens' in o:
        o.show_in_front = False
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
s.frame_set(6)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
    if area.type == 'PROPERTIES':
        area.spaces.active.context = 'OBJECT'
bpy.data.texts.new('FlightLights_README').write(
    'FlightLights のカスタムプロパティで Navigation と Landing を 0〜1 で調整します。\n'
    'Beacon と Strobe のキーは 30 fps / 90 フレームの定数補間。0〜89 がプレビュー範囲です。\n'
    'カメラは Cam_Portal, Cam_Introduction, Cam_Controls_番号_部位名。機首は -Y。\n'
    '発光の確認にはレンダー表示を使います。F12 では既存のグレア処理も有効です。\n')
bpy.ops.wm.save_as_mainfile(filepath=str(dest), copy=True, compress=True, relative_remap=True)
