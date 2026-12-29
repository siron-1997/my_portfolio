"""Blender headless QA. Pass a single export or the root of the three studies."""
from collections import Counter
from pathlib import Path
import math
import sys

import bpy
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import forest_nodes as wood

base = Path(sys.argv[sys.argv.index("--")+1]).resolve()


def triangles(name, material=None):
    mesh = bpy.context.scene.objects[name].data
    return Counter(tuple(sorted(tuple(mesh.vertices[i].co) for i in poly.vertices))
                   for poly in mesh.polygons if not material or
                   mesh.materials[poly.material_index].name == material)


def terrain(name, project=False):
    mesh = bpy.context.scene.objects[name].data
    return BVHTree.FromPolygons([(v.co.x,v.co.y,0 if project else v.co.z) for v in mesh.vertices],
                                [p.vertices[:] for p in mesh.polygons],all_triangles=True)


def snapshot():
    return Counter((inst.object.name,tuple(round(v,4) for v in inst.matrix_world.translation))
                   for inst in bpy.context.evaluated_depsgraph_get().object_instances
                   if inst.is_instance and inst.parent.original.name == wood.HOST)


def imported(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path),import_shading='FLAT')


imported(HERE.parents[1] / "frontend/public/models/gltf/Geo_Terrain.glb")
land = triangles('SM_Terrain','M_Terrain_Test')
river = triangles('Rivver','M_River')
folders = [base] if (base / 'Home_Passage.blend').is_file() else [base / plan for plan in wood.PLANS]
for folder in folders:
    bpy.ops.wm.open_mainfile(filepath=str(folder/"Home_Passage.blend"))
    host = bpy.data.objects[wood.HOST]
    plan = host['preset']
    assert triangles("Terrain") == land and triangles("River") == river
    ground = terrain("Terrain")
    channel = terrain("River",True)
    layer = snapshot()
    modifier = host.modifiers[0]
    config = {k: modifier[modifier.node_group.interface.items_tree[k].identifier] for k,*_ in wood.KNOBS}
    rows = wood.survey(host)
    assert rows and sum(layer.values()) == 2 * len(rows), (plan,len(rows),sum(layer.values()))
    for row in rows:
        xyz = tuple(round(c,4) for c in row['position'])
        x,y,z=row['position']
        for name in wood.SOURCES[:2] if row['near'] else wood.SOURCES[2:]:
            assert layer['Model • '+name,xyz] == 1, (name,xyz)
        assert all(v > 0 for v in row['scale'])
        hit,normal,_,distance = ground.find_nearest((x,y,z))
        assert distance < .001, (xyz, distance)
        projected = channel.find_nearest((x,y,0))[3]
        assert abs(row["bank"]-projected)<.001 and projected>=config['Bank setback'],(xyz,projected,row['bank'])
        slope = math.degrees(math.acos(max(-1,min(1,normal.z))))
        assert abs(slope-row["slope"])<.06 and slope<config['Slope limit'],(slope,row['slope'],xyz)
        assert y > 20 or abs(x-1)>=config['Path half width']
    print('SITES',plan,len(rows),'min setback',round(min(r['bank'] for r in rows),2),
          'max slope',round(max(r['slope'] for r in rows),1),'height',
          round(min(r['height'] for r in rows),1),round(max(r['height'] for r in rows),1))
    # Editable controls in a reopened file must actually change the point field.
    for key,value in [('Density',.3), ('Bank setback',15.),('Slope limit',17.)]:
        wood.update(host,**{key:value})
        changed = wood.survey(host)
        assert 0 < len(changed) < len(rows), (key,len(rows),len(changed))
        wood.update(host,**{key:config[key]})
    wood.update(host,Seed=config['Seed']+1)
    assert snapshot()!=layer
    wood.update(host,Seed=config['Seed'])
    assert snapshot()==layer
    imported(folder/'Home_Passage.glb')
    assert triangles("Terrain") == land and triangles("River") == river
    print('VERIFIED',plan,'sites, trunks, live controls, original terrain and river in Blender and GLB')
