"""Blender 5.1, run from the repository with blender -b -t 4 --python-exit-code 1 -P tools/home/passage.py -- <studio-directory>.

Use --study --forest meadow|valley|foothill for a separate proposal. Source
coordinates use glTF Y up. The Blender graph generates the complete forest.
The door ground level and the small props are the only storyboard placements.
"""
import argparse
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

HERE = Path(__file__).resolve().parent
MODELS = HERE.parents[1] / "frontend/public/models/gltf"
sys.path.insert(0, str(HERE))
import forest_nodes as woodland

parser = argparse.ArgumentParser()
parser.add_argument('studio', type=Path)
parser.add_argument('--forest', choices=woodland.PLANS, default='valley')
parser.add_argument('--study', action='store_true', help='Keep the proposed GLB beside the .blend')
args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
STUDIO = args.studio.resolve()
STUDIO.mkdir(exist_ok=True, parents=True)
storyboard = json.loads((HERE / "placement.json").read_text(encoding="utf8"))
place = {key: storyboard[key] for key in ("doorGround","bushes","rocks")}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
to_blender = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
to_gltf = to_blender.transposed()


def point(v):
    return Vector((v[0], -v[2], v[1]))


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


def rgb(hex_code):
    return tuple(i / 255 for i in bytes.fromhex(hex_code))


def surface(role, tint):
    mat = bpy.data.materials.new(role)
    mat.diffuse_color = tuple(c ** 2.2 for c in rgb(tint)) + (1,)
    mat.roughness = 1
    return mat


def mesh(name, verts, faces, mat, colors=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([point(v) for v in verts], [], faces)
    data.materials.append(mat)
    data.update()
    if colors is not None:
        # Numeric sRGB values for the display-space shader, with flat per-face colors.
        attr = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="CORNER")
        for poly, shade in zip(data.polygons, colors, strict=True):
            for i in poly.loop_indices:
                attr.data[i].color = (*rgb(shade), 1)
    return data


def add(group, name, data=None, pos=(0, 0, 0), size=1, parent=None):
    ob = bpy.data.objects.new(name, data)
    group.objects.link(ob)
    ob.parent = parent
    ob.location = point(pos)
    ob.scale = (size,) * 3
    return ob


def original(name, material):
    obj = scene.objects[name]
    vertices, faces, seen = [], [], {}
    for poly in obj.data.polygons:
        if obj.data.materials[poly.material_index].name != material:
            continue
        f = []
        for i in poly.vertices:
            if i not in seen:
                seen[i] = len(vertices)
                vertices.append(to_gltf @ obj.data.vertices[i].co)
            f.append(seen[i])
        faces.append(f)
    return vertices, faces


for filename in ("Geo_Terrain", "Geo_Door"):
    bpy.ops.import_scene.gltf(filepath=str(MODELS / (filename + ".glb")), import_shading="FLAT")
land = original("SM_Terrain", "M_Terrain_Test")
water = original("Rivver", "M_River")
panel = original("SM_DoorPanel", "M_WoodA")
frame = original("SM_DoorFrame", "M_WoodB")
assert [len(f) for _, f in (land, water, panel, frame)] == [2961, 204, 188, 32]
bpy.data.batch_remove(ids=list(scene.objects))
bpy.data.orphans_purge(do_recursive=True)

world = collection("01   Relief & river")
forest = collection("02   Pines")
foreground = collection("03   Foreground")
gateway = collection("04   Threshold")
sky = collection("05   Sky")
weather = collection("06   Weather")
rig = collection("07   Camera studies")
add(world, "Terrain", mesh("Terrain", *land, surface("Ground", "1f5577")))
# Derive UVs once from cross sections of the original river. +V follows
# its centreline downstream. Preserve both banks and the split vertices.
river = mesh("River", *water, surface("Water", "5f7192"))
stations = [(v.x+v.z,v.x-v.z) for v in water[0]]
sections = {}
distance = 0
previous = None
for station in sorted(set(s for s,_ in stations)):
    across = []
    for edge in river.edges:
        (a,x), (b,y) = (stations[i] for i in edge.vertices)
        if a != b and min(a,b) <= station <= max(a,b):
            across.append(x+(y-x)*(station-a)/(b-a))
    left, right = min(across), max(across)
    center = (left+right)*.5
    if previous is not None:
        distance += math.dist((station,center),previous)/math.sqrt(2)
    previous = station,center
    sections[station] = (left,right-left,distance)
uv = river.uv_layers.new(name="Downstream")
for loop in river.loops:
    s,x = stations[loop.vertex_index]
    left,width,along = sections[s]
    uv.data[loop.index].uv = ((x-left)/width if width > .001 else .5, 1-along)
add(world, "River", river)


def frustum(n, lower, upper, bottom, top, cap=False):
    verts, faces = [], []
    for y, r in ((lower, bottom), (upper, top)):
        for j in range(n if r else 1):
            a = 2 * math.pi * j / n
            verts.append((r * math.sin(a), y, r * math.cos(a)))
    for j in range(n):
        k = (j + 1) % n
        if top:
            faces.extend([(j, k, k + n), (j, k + n, j + n)])
        else:
            faces.append((j, k, n))
    if cap:
        for j in range(1, n - 1):
            faces.extend([(0, j + 1, j), (n, n + j, n + j + 1)])
    return verts, faces


def combined(parts):
    verts, faces, colors = [], [], []
    for (vertices, polygons), shade in parts:
        offset = len(verts)
        verts.extend(vertices)
        faces.extend(tuple(i + offset for i in f) for f in polygons)
        colors.extend([shade] * len(polygons) if isinstance(shade, str) else shade)
    return verts, faces, colors


def scatter(group, name, data, poses, parent=None):
    # Blender's glTF exporter only batches linked siblings under a common node.
    if parent is None:
        parent = add(group, name + "Instances")
    for i, pose in enumerate(poses):
        obj = add(group, f"{name}.{i:03d}", data, parent=parent)
        if len(pose) == 6:
            x, y, z, s, sy, turn = pose
            obj.location = point((x, y, z))
            obj.rotation_euler.z = turn
            obj.scale = (s, s, sy)
        else:
            m = Matrix([pose[i:i+4] for i in range(0, 16, 4)]).transposed()
            obj.matrix_local = to_blender @ m @ to_gltf
            if parent:
                obj.location -= parent.location


# Only the model prototypes are defined here. All planting and variation
# happen in the live Geometry Nodes modifier on the original terrain.
leaves = surface("Needles", "06293f")
bark = surface("Bark", "2b2036")
# Two faces for the crown and one tapered trunk keep the original three
# triangles per distant tree. Sink the root below grade and overlap the crown.
pine = mesh("Pine", [(-.84,1.04,-.11),(.035,.84,.47),(.86,1.12,-.08),(0,4.65,0)],
            [(0,1,3),(1,2,3)], leaves)
stem = mesh("PineTrunk", [(-.158,-.6,0),(.158,-.6,0),(0,2.85,0)], [(0,1,2)], bark)
trunk = mesh("Trunk", *frustum(5, -1, 10, .35, .13), bark)


def whorl(bottom, top, radius, rotation):
    v, f = frustum(5,bottom,top,radius,0)
    # Uneven bough lengths break up straight lines along the skirt of a fir.
    sin, cos = math.sin(rotation), math.cos(rotation)
    for i,dy in enumerate([-.24,.18,-.41,.1,.39]):
        x,y,z = v[i]
        v[i] = ((x*cos-z*sin)*(1+.14*dy), y+dy, (z*cos+x*sin)*(1+.14*dy))
    return v,f


crowns = combined([(whorl(3.15,10.15,2.6,0), ["072c41","09334a","0c3549","06273a","092d42"]),
                   (whorl(6.65,14,1.95,.46), ["103c4e","104257","0b3445","093148","0e374b"])])
crown = mesh("Crown", *crowns[:2], surface("Spruce","0b3445"), crowns[2])

# Same icosahedral facets and orientation as the storyboard.
t = (1 + math.sqrt(5)) / 2
ico = [Vector(v).normalized() for v in [
    (-1,t,0),(1,t,0),(-1,-t,0),(1,-t,0),(0,-1,t),(0,1,t),
    (0,-1,-t),(0,1,-t),(t,0,-1),(t,0,1),(-t,0,-1),(-t,0,1)]]
sides = [(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),
         (11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),
         (3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
for key, name, shade in [("bushes","Bush","23504a"),("rocks","Rock","5b3145")]:
    scatter(foreground, name, mesh(name, ico, sides, surface(name, shade)), place[key])

def cloud_banks():
    # Far to near for alpha blending. Each cloud is a pair of uneven strips,
    # with a sunlit crown and a darker, flatter base. Bake the pivot into UV
    # and store face brightness, cloud-cover threshold and drift rate in RGB.
    randoms = random.Random(721)
    verts, faces, pivots, colors = [], [], [], []
    # Each bank has its own skyline. Sample heights are in tenths of the
    # nominal rise. Signed offsets add separate wisps on the up/downwind side.
    #    X, height, half-width, rise, onset, upper profile, wisp offset
    for depth, pace, bank in [
        (545, .34, [
            (-1.12,.39,.29,.104,.40,[1,2,5,6,4,4,8,9,9,5,3,2],0),
            (-.67,.37,.26,.094,.63,[1,1,2,3,3,2,2,4,3,2],-.45),
            (-.25,.40,.31,.112,.50,[3,6,6,5,9,11,10,7,6,4,3,3,2,1],0),
            (.18,.365,.28,.111,.28,[1,2,2,5,6,5,7,10,11,8,5,4,2],.55),
            (.63,.403,.32,.101,.58,[2,5,7,6,8,9,8,7,5,5,3,4,3],0),
            (1.10,.36,.29,.099,.78,[2,4,5,5,4,3,6,8,7,3],-.75)]),
        (472, .61, [
            (-1.26,.303,.25,.081,.54,[1,2,5,4,4,6,6,5,3,2],.74),
            (-.87,.310,.19,.067,.16,[2,6,7,5,4,2,1],0),
            (-.40,.336,.212,.066,.035,[1,3,6,6,5,11,14,14,11,6,7,6,3,2],-.8),
            (.04,.310,.27,.094,.70,[2,4,9,9,8,6,7,5,3,2,3,2],0),
            (.47,.286,.266,.059,.105,[1,2,2,3,4,4,3,5,4,2,1],.67),
            (.88,.335,.28,.081,.36,[1,1,3,2,4,8,12,11,8,9,6,3],0)]),
        (400, .98, [
            (-1.18,.247,.16,.046,.67,[4,6,9,8,4,6,2],0),
            (-.78,.28,.235,.055,.44,[1,2,4,5,4,7,9,8,5,2],.84),
            (-.505,.233,.158,.041,.21,[2,7,10,8,3,4,3,1],0),
            (-.17,.263,.19,.043,.80,[2,3,2,4,4,3,2],-.55),
            (.245,.248,.166,.047,.46,[1,3,7,11,11,10,5,5,3],0),
            (.65,.217,.186,.056,.60,[1,1,2,2,3,6,8,6,4],-.63),
            (1.04,.264,.213,.045,.29,[2,4,6,6,8,11,9,6,3,2],.45)])
    ]:
        for cx,cy,half,rise,onset,profile,wisp in bank:
            x,y = cx*depth,5+cy*depth
            speed = pace*randoms.uniform(.89,1.02)
            def vertex(t, h):
                verts.append((x+(2*t-1)*half*depth, y+h*rise*depth, -depth))
                pivots.append((x,1-y))
                return len(verts)-1
            def strip(lower, upper, shade):
                # Triangulate each concave outline in Blender. A fan can fold
                # over the lobes and leave bright double-blended slivers.
                contour = lower + upper[-2:0:-1]
                polygon = [Vector(verts[i]) for i in contour]
                for a,b,c in tessellate_polygon([polygon]):
                    cross = (polygon[b]-polygon[a]).cross(polygon[c]-polygon[a])
                    assert cross.z > 0
                    faces.append((contour[a],contour[b],contour[c]))
                    colors.append(bytes([round(255*randoms.uniform(*shade)),round(255*onset),round(255*speed)]).hex())
            left,right = vertex(0,0),vertex(1,0)
            height = max(profile)/10
            top = [left]+[vertex((j+randoms.uniform(-.24,.24))/(len(profile)+1),
                                h*.1*randoms.uniform(.95,1.05))
                          for j,h in enumerate(profile,1)]+[right]
            seam = [left]+[vertex(t+randoms.uniform(-.04,.04),height*randoms.uniform(.01,.046))
                           for t in (.19,.51,.79)]+[right]
            base = [left]+[vertex(t+randoms.uniform(-.02,.02),-height*randoms.uniform(.06,.17))
                           for t in (.11,.29,.46,.68,.86)]+[right]
            strip(base,seam,(.17,.54))
            strip(seam,top,(.62,.99))
            if wisp:
                # Keep detached wisps on the parent's pivot and wind speed.
                centre = .5 + wisp*.59
                span = randoms.uniform(.11,.25)
                level = -.22*height-.09
                l,r = vertex(centre-span,level),vertex(centre+span,level)
                strip([l,vertex(centre,level-.04),r],
                      [l,vertex(centre-span*.52,level+.052),vertex(centre+.22*span,level+.078),r],
                      (.55,.84))
    data = mesh("Clouds",verts,faces,surface("Cloud","fbe9b8"),colors)
    uv = data.uv_layers.new(name="CloudCenter")
    for loop in data.loops:
        uv.data[loop.index].uv = pivots[loop.vertex_index]
    add(sky,"Clouds",data)


cloud_banks()
ridge = BVHTree.FromPolygons(*land)
az = math.radians(13)
elevation = .35
while elevation > 0:
    ray = (math.sin(az), math.tan(elevation), -math.cos(az))
    if ridge.ray_cast(Vector((1,5,20)), Vector(ray))[0] is not None:
        break
    elevation -= .004
disc = [(math.cos(i*math.pi/20), math.sin(i*math.pi/20), 0) for i in range(40)]
sun = add(sky, "Sun", mesh("Disc", disc + [(0,0,0)], [(40,i,(i+1)%40) for i in range(40)],
                          surface("Disc","ffac08")),
          (1+620*math.sin(az), 5+620*math.tan(elevation+.022), 20-620*math.cos(az)), 34)
sun.rotation_euler.z = az
# Paint the sky and forest palettes offline. Values are in display sRGB.
# The point light, silhouette and camera remain common to all variants.
from runpy import run_path
sun["palettes"] = json.dumps(run_path(str(HERE/"palettes.py"))["palettes"](elevation), separators=(",",":"))
rng = random.Random(1997)
def flecks(name, group, count, generator, color):
    verts, faces = [], []
    for i in range(count):
        x,y,z,r = generator()
        if group == weather:
            # A constant Z per facet keeps its three corners on the same
            # phase of the falling loop. Local Y is its silhouette only.
            y = 0
        verts.extend([(x-r,y-r*.4,z),(x+r,y-r*.4,z),(x,y+r,z)])
        faces.append((3*i,3*i+1,3*i+2))
    return add(group,name,mesh(name,verts,faces,surface(name,color)))

flecks("Stars",sky,190,lambda: (rng.uniform(-505,505),rng.uniform(75,281),-610,rng.uniform(.32,1.07)),"fff6de")
# Small foreground accents follow a looping fall cycle. These are never
# driven by scroll or attracted to the opening.
flecks("Flurry",weather,175,lambda: (rng.uniform(-13,13),rng.uniform(-9,9),rng.uniform(-22,-4),rng.uniform(.013,.039)),"ffffff")
flecks("Foliage",weather,55,lambda: (rng.uniform(-14,14),rng.uniform(-10,10),rng.uniform(-24,-6),rng.uniform(.022,.059)),"ffc6b9")

# The door stock is never remeshed. Only the old handle is omitted.
def board_colors(stock, is_frame=False):
    verts, faces = stock
    colors = []
    for f in faces:
        a,b,c = v = [verts[i] for i in f]
        n = (b-a).cross(c-a).normalized()
        if is_frame:
            colors.append("5b2b4d" if n.z > .9 else "7a3d55")
        elif n.z > .97:
            col = all(.04 < p.x < .31 for p in v) or all(-.31 < p.x < -.04 for p in v)
            small = max(p.y for p in v) - min(p.y for p in v) < .62
            colors.append("c27a52" if col and small else "9c5540")
        else:
            colors.append("5b2b38" if n.z < .2 else "dc9a68" if n.y > .2 else "6b3138" if n.y < -.2 else "83423c")
    return colors


def box(w,h,d,x,y,z):
    verts = [(x+i*w/2,y+j*h/2,z+k*d/2) for k in [-1,1] for j in [-1,1] for i in [-1,1]]
    faces = [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(1,3,7,5),(0,4,6,2)]
    return verts,faces


def painted(name, parts):
    v,f,c = combined(parts)
    return mesh(name,v,f,paint,c)


paint = surface("Paint","9c5540")
door = add(gateway, "Door", pos=(1, place["doorGround"]+.14, -10), size=3.7)
add(gateway, "Frame", painted("Frame", [(frame,board_colors(frame, True))]), parent=door)
# Pivot on the front left edge, so the grip comes out towards positive Z.
hinge = add(gateway, "Hinge", pos=(-.3965,0,.05), parent=door)
grip_v,grip_f = frustum(7,-.0275,.0275,.01,.026,True)
grip = ([(.3465+x,.95-z,.085+y) for x,y,z in grip_v],grip_f)
leaf = painted("Leaf",[(panel,board_colors(panel)),(box(.07,.1,.006,.3465,.95,.053),"4a2340"),(grip,"e9c27a")])
add(gateway,"Leaf",leaf,(.3965,0,-.05),parent=hinge)
# Put the mask behind the outward swinging panel. The aperture has its own depth.
aperture = mesh("Aperture",[(-.4,.02,0),(.4,.02,0),(.4,2.02,0),(-.4,2.02,0)],
                [(0,1,2,3)],surface("Portal","05070b"))
aperture_uv = aperture.uv_layers.new(name="Doorway")
for loop in aperture.loops:
    aperture_uv.data[loop.index].uv = ((0,0),(1,0),(1,1),(0,1))[loop.vertex_index]
opening = add(gateway,"Aperture",aperture,(0,0,-.001),parent=door)
# Match the violet halo in Works and its near-black page background.
opening["topColor"] = "1b0f4a"
opening["bottomColor"] = "05070b"
lamp = bpy.data.lights.new("DoorLight", "POINT")
light_color = tuple(((v+.055)/1.055)**2.4 for v in rgb("dda862"))
if lamp.node_tree:
    emission = next(node for node in lamp.node_tree.nodes if node.type == "EMISSION")
    emission.inputs["Color"].default_value = (*light_color,1)
else:
    lamp.color = light_color
lamp.energy = 120 * (4*math.pi)/683  # 120 cd in KHR_lights_punctual
lamp.use_shadow = False
add(gateway,"DoorLight",lamp,(1,place["doorGround"]+2.045*3.7+.5,-8.5))

# Identical orientation at every frame. A lens shift keeps the summit in
# view while approaching on a level axis, with no roll, zoom or lens pulse.
scene.frame_start = 0
scene.frame_end = 140
scene.render.resolution_x = 1440
scene.render.resolution_y = 810
scene.render.fps = 25
for frame, label in [(0,"Forest"), (55,"Approach"), (110,"Door"), (130,"Threshold"), (140,"Works")]:
    scene.timeline_markers.new(label, frame=frame)
for label,keys,fov in [
    ("Portrait", [(0,5.2,29,.10,0),(55,4.8,18,.064,14),(100,3.9,4,.02,80),
                  (130,3.7,-8.35,0,100),(140,3.7,-13.4,0,100)],46),
    ("Landscape",[(0,5.35,31,.102,0),(55,4.9,19,.068,14),(110,3.85,1.8,.008,82),
                  (130,3.7,-8.48,0,100),(140,3.7,-13.4,0,100)],42),
]:
    camera = add(rig, label, bpy.data.cameras.new(label))
    camera.data.sensor_fit = "VERTICAL"
    camera.data.clip_end = 1600
    camera.data.passepartout_alpha = 1
    camera.rotation_euler.x = math.pi/2
    camera.data.lens = camera.data.sensor_height/(2*math.tan(math.radians(fov)/2))
    scene.camera = camera
    hinge.animation_data_clear()
    for at,y,z,shift,angle in keys:
        camera.location = point((1,y,z))
        camera.data.shift_y = shift
        camera.keyframe_insert("location",frame=at)
        camera.data.keyframe_insert("shift_y",frame=at)
        hinge.rotation_euler.z = -math.radians(angle)
        hinge.keyframe_insert("rotation_euler",frame=at)
    depth = camera.animation_data.action.layers[0].strips[0].channelbags[0].fcurves.find("location",index=1)
    for i,key in enumerate(depth.keyframe_points):
        key.handle_left_type = key.handle_right_type = "FREE"
        for sign in (-1,1):
            if 0 <= i+sign < len(keys):
                dt = (keys[i+sign][0]-keys[i][0])/3
                pos = key.co + Vector((dt,dt*[.16,.25,.41,.52,.46][i]))
                if sign < 0:
                    key.handle_left = pos
                else:
                    key.handle_right = pos
    depth.update()
    samples = []
    for at in range(141):
        scene.frame_set(at)
        samples.extend(round(n,6) for n in (camera.location.z,-camera.location.y,
            camera.data.shift_y, fov, hinge.rotation_euler.z))
    hinge[label] = samples
    assert all(samples[i+1] > samples[i+6] for i in range(0,700,5))

scene.frame_set(0)
host = woodland.make_forest(forest, dict(Trunk=trunk,Crown=crown,Pine=pine,PineTrunk=stem),args.forest)
destination = (STUDIO if args.study else MODELS) / "Home_Passage.glb"
woodland.export(host,destination,STUDIO/"trees.json")
for obj in weather.objects:
    obj.hide_set(True)
scene.objects["Stars"].hide_set(True)
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Dusk")
scene.world.color = (.21,.48,.46)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            v = area.spaces.active
            v.region_3d.view_perspective = "CAMERA"
            v.shading.color_type = "MATERIAL"
            v.shading.background_type = "WORLD"
            v.overlay.show_overlays = False
            v.clip_end = 1600
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'PROPERTIES':
            area.spaces.active.context='MODIFIER'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(STUDIO/"Home_Passage.blend"), compress=True)
