"""Optional aerial stills. Change the camera and lighting in memory only."""
import sys
from pathlib import Path
import bpy
from mathutils import Vector

base=Path(sys.argv[sys.argv.index("--")+1]).resolve()
for preset in (sys.argv[sys.argv.index("--")+2:] or ("meadow","valley","foothill")):
    folder=base/preset
    bpy.ops.wm.open_mainfile(filepath=str(folder/'Home_Passage.blend'))
    s=bpy.context.scene
    s.render.engine='CYCLES'
    s.cycles.device='CPU'
    s.cycles.samples=5
    s.cycles.max_bounces=1
    s.cycles.use_denoising=True
    s.render.resolution_percentage=100
    s.render.resolution_x=1440
    s.render.resolution_y=810
    s.frame_set(0)
    for key in ('05   Sky','06   Weather'):
        bpy.data.collections[key].hide_render=True
    sun=bpy.data.lights.new('Canopy light','SUN')
    sun.energy=2.65
    sun.angle=.1
    lamp=bpy.data.objects.new("West",sun)
    s.collection.objects.link(lamp)
    lamp.rotation_euler=Vector((.82,.34,-1)).to_track_quat('-Z','Y').to_euler()
    s.world.color=(.51,.62,.79)
    for node in s.world.node_tree.nodes:
        if node.type == 'BACKGROUND':
            node.inputs['Color'].default_value=(.65,.8,1.,1.)
            node.inputs['Strength'].default_value=.86
    s.view_settings.view_transform="Standard"
    for role,hex_rgb in dict(Ground="9bc681",Water="5cb8cc",Bark="513b31",Paint="ff7036",
                              Spruce="22654e",Needles="215b4d",Bush="568855",Rock="857b6a").items():
        mat=bpy.data.materials[role]
        mat.diffuse_color=tuple((c/255)**2.2 for c in bytes.fromhex(hex_rgb))+(1,)
        for node in mat.node_tree.nodes:
            if node.type=='BSDF_PRINCIPLED':
                node.inputs['Base Color'].default_value=mat.diffuse_color
                node.inputs['Roughness'].default_value=1.
    view=s.camera
    view.animation_data_clear()
    view.data.animation_data_clear()
    view.data.sensor_fit='HORIZONTAL'
    view.data.type='ORTHO'
    view.data.ortho_scale=272
    view.data.shift_y=0
    view.location=(0,-167,231)
    view.rotation_euler=(Vector((0,75,2))-view.location).to_track_quat('-Z','Y').to_euler()
    s.render.image_settings.file_format="PNG"
    s.render.filepath=str(folder/'aerial.png')
    bpy.ops.render.render(write_still=True)
