"""A live Geometry Nodes forest. Only the final instance transforms are baked for glTF."""
import json
import math
from pathlib import Path

import bpy

from tree_shadows import bake_tree_shadows

# The same fields control all three layouts. No input tree positions or height map.
#                       seed min gap density bank moist band dry share slope limit timberline
#                       grove scale  gaps   height   clearing   first row (Y)   near rate
PLANS = {
    "meadow":   (219, 2.85, 1.03, 4.6, 24., .24, 36., 38., 26., .389, 10.4, 9.2, -8., 1.55),
    # The original study used 1.23. Keep its seed and thin the same sites to 282.
    "valley":   (490, 2.53, .61146, 3.1, 37., .55, 42., 48., 38., .403, 11.2,  7., -10., 1.48),
    "foothill": (594, 2.40, 1.29, 6.5, 58., .80, 44., 54., 50., .40, 11.8,  6.0, -8., 1.17),
}
KNOBS = [
    ("Seed", "Int", 0, 100000, "Reseed the Poisson sampling and the individual trees"),
    ("Spacing", "Float", 1.5, 8, "Minimum spacing between candidate points on the terrain"),
    ("Density", "Float", 0, 2, "Probability multiplier inside the habitat"),
    ("Bank setback", "Float", 0, 20, "Clear horizontal distance from the actual water footprint"),
    ("Moist belt", "Float", 4, 100, "Width of the fertile strip behind each bank"),
    ("Dry density", "Float", 0, 1, "Relative density far from water"),
    ("Slope limit", "Float", 12, 70, "Maximum planting angle in degrees"),
    ("Tree line", "Float", 12, 115, "Absolute elevation at which trees disappear"),
    ("Grove size", "Float", 5, 100, "Horizontal noise wavelength"),
    ("Patch cutoff", "Float", .2, .68, "Higher values open larger gaps between groups"),
    ("Tree height", "Float", 2, 18, "Typical mature height on level, moist ground"),
    ("Path half width", "Float", 4, 20, "Sight line along the approach to the door"),
    ("Front edge", "Float", -21, 10, "Near limit along the camera axis"),
    ("Near density", "Float", 0, 3, "Density multiplier around the approach"),
]
SOURCES = ("Trunk", "Crown", "PineTrunk", "Pine")
HOST = "Forest • Geometry Nodes"


class Graph:
    """Small socket helpers. Lay nodes out in dependency order, including subgroups."""
    def __init__(self, title, inputs, outputs):
        self.tree = bpy.data.node_groups.new(title, 'GeometryNodeTree')
        for direction, sockets in [('INPUT', inputs), ('OUTPUT', outputs)]:
            for name, kind in sockets:
                self.tree.interface.new_socket(name=name, in_out=direction, socket_type='NodeSocket' + kind)
        self.inputs = self.node('NodeGroupInput','Controls').outputs
        self.output = self.node('NodeGroupOutput','Result')

    def wire(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def node(self, kind, label, values=None, **settings):
        node = self.tree.nodes.new(kind)
        node.label = label
        node.width = 204
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (values or {}).items():
            self.wire(node.inputs[key], value)
        return node

    def finish(self, *outputs):
        for socket, value in zip(list(self.output.inputs)[:len(outputs)], outputs, strict=True):
            self.wire(socket, value)
        columns = {}
        def column(n):
            if n not in columns:
                columns[n] = max((column(l.from_node) + 1 for s in n.inputs for l in s.links), default=0)
            return columns[n]
        levels = {}
        for n in self.tree.nodes:
            levels.setdefault(column(n), []).append(n)
        for i, nodes in levels.items():
            heights = [195 + 26 * sum(s.enabled and not s.hide for s in [*n.inputs,*n.outputs])
                       + (280 if n.bl_idname == 'ShaderNodeTexNoise' else 0) for n in nodes]
            top = sum(heights) / 2
            for n,h in zip(nodes,heights):
                n.location = (i*288-600,top)
                top -= h
                n.select = False
        return self.tree

    def use(self, tree, label, *args):
        node = self.node('GeometryNodeGroup', label, dict(enumerate(args)), node_tree=tree)
        node.width = 235
        return node.outputs

    def obj(self, name, instance=False):
        return self.node('GeometryNodeObjectInfo', name, {0:bpy.data.objects[name],1:instance},
                         transform_space='ORIGINAL' if instance else 'RELATIVE').outputs

    def math(self, kind, a, b=None, label=''):
        values = {0:a}
        if b is not None:
            values[1] = b
        return self.node('ShaderNodeMath',label or kind.title(),values,operation=kind).outputs[0]

    def add(self,a,b,label=''):
        return self.math('ADD',a,b,label)

    def sub(self,a,b,label=''):
        return self.math('SUBTRACT',a,b,label)

    def mul(self,*items):
        a = items[0]
        for b in items[1:]:
            a = self.math('MULTIPLY',a,b)
        return a

    def fade(self, label, x, a,b, lo=0.,hi=1.):
        return self.node('ShaderNodeMapRange',label,{0:x,1:a,2:b,3:lo,4:hi},
                         interpolation_type='SMOOTHSTEP',clamp=True).outputs[0]

    def vec(self, x,y,z):
        return self.node('ShaderNodeCombineXYZ','XYZ',{0:x,1:y,2:z}).outputs[0]

    def vector(self, operation, a, b, label):
        n = self.node('ShaderNodeVectorMath',label,{0:a,1:b},operation=operation)
        return n.outputs[1 if operation in ('DISTANCE','DOT_PRODUCT') else 0]

    def at(self):
        return self.node('GeometryNodeInputPosition','Site position').outputs[0]

    def xyz(self,v):
        return self.node('ShaderNodeSeparateXYZ','Axes',{0:v}).outputs

    def rand(self, lo, hi, channel):
        return self.node('FunctionNodeRandomValue','Stable per tree',{2:lo,3:hi,8:channel},
                         data_type='FLOAT').outputs[1]


def habitat():
    g=Graph("01  •  Hillsides and water",[
        ("River","Geometry"),("Surface normal","Vector"),("Setback","Float"),
        ("Moist belt","Float"),("Dry density","Float"),("Slope limit","Float"),("Tree line","Float")],
        [("Habitat","Float"),("Vigour","Float"),("Slope degrees","Float"),("Bank distance","Float")])
    river,normal,gap,belt,dry,limit,line = list(g.inputs)[:7]
    pos = g.at()
    # Project temporary node data only. Geometry Proximity uses the entire
    # flooded footprint, so a point in the channel has distance zero.
    xy = g.vector('MULTIPLY',pos,(1,1,0),'Plan position')
    flat = g.node('GeometryNodeSetPosition','River footprint',{'Geometry':river,'Position':xy}).outputs[0]
    d = g.node('GeometryNodeProximity','To nearest wet face',
               {'Geometry':flat,'Sample Position':xy},target_element='FACES').outputs['Distance']
    cos = g.vector('DOT_PRODUCT',normal,(0,0,1),'Normal vs vertical')
    slope = g.math('DEGREES',g.math('ARCCOSINE',cos),label='Inclination in degrees')
    gentle = g.fade('Keep gentle slopes',slope,8,limit,1,0)
    shore = g.fade('Open banks',d,gap,g.add(gap,4))
    fertile = g.fade('Riparian strip',d,g.add(gap,4),g.add(gap,belt),1,dry)
    lowland = g.fade('Tree line',g.xyz(pos)['Z'],g.mul(line,.56),line,1,0)
    density = g.mul(shore,fertile,gentle,lowland)
    strength = g.mul(g.add(.64,g.mul(.36,gentle)),g.add(.72,g.mul(.28,fertile)),
                     g.add(.84,g.mul(.16,shore)),g.add(.78,g.mul(.22,lowland)))
    return g.finish(density,strength,slope,d)


def clearings():
    g=Graph("02  •  Clearings and groves",[
        ("Door position","Vector"),("Width","Float"),("Front","Float"),("Near gain","Float"),
        ("Grove size","Float"),("Cutoff","Float")],
        [("Weight","Float"),("Grove","Float"),("Near","Bool"),("Facing","Float")])
    door,width,front,gain,period,cutoff = list(g.inputs)[:6]
    pos = g.at()
    x,y,_ = g.xyz(pos)
    dx,dy,_ = g.xyz(g.vector('SUBTRACT',pos,door,'Relative to the doorway'))
    ax = g.math('ABSOLUTE',dx,label='Across the approach')
    # The path broadens around the opening, then merges into the forest.
    reach = g.math('MAXIMUM',0,g.sub(dy,10))
    clear = g.fade('Keep the door visible', g.add(ax,g.mul(.39,reach)),width,g.add(width,3.2))
    front_mask = g.fade('Leave the camera clear',y,front,g.add(front,4))
    # Include overscan for wide desktop layouts. Do not populate hidden terrain.
    edge = g.add(4,g.mul(1.02,g.add(y,31)))
    bounds = g.mul(front_mask,g.math('LESS_THAN',ax,edge),g.fade('Far range',y,172,241,1,0))
    local = g.fade('Clearing edges',y,8,46,gain,1)
    noise = g.node('ShaderNodeTexNoise','Uneven woodland patches',{
        'Vector':g.vector('MULTIPLY',pos,(1,.82,.32),'Grove proportions'),
        'Scale':g.math('DIVIDE',1,period),'Detail':2.4,'Roughness':.56,'Distortion':.23},
        noise_dimensions='3D').outputs[0]
    patch = g.fade('Separate the groves',noise,cutoff,g.add(cutoff,.175),.024,1)
    facing = g.math('ARCTAN2',g.mul(dx,-1),g.add(12,y),'Face the camera route')
    near = g.math('LESS_THAN',g.vector('DISTANCE',pos,door,'Detail radius'),36)
    return g.finish(g.mul(clear,bounds,local,patch),patch,near,facing)


def proportions():
    g=Graph("03  •  Growth and orientation",[
        ("Height","Float"),("Vigour","Float"),("Grove","Float"),("Near","Bool"),("Facing","Float")],
        [("Scale","Vector"),("Yaw","Float"),("Height","Float")])
    baseline,vigour,patch,near,facing = list(g.inputs)[:5]
    # Both levels of detail use the same physical height and crown diameter.
    h = g.mul(baseline,vigour,g.add(.83,g.mul(patch,.17)),g.rand(.68,1.26,318))
    radius = g.mul(h,g.rand(.142,.207,941))
    def choose(a,b,label):
        return g.node('GeometryNodeSwitch',label,{0:near,1:b,2:a},input_type='FLOAT').outputs[0]
    sx = g.math('DIVIDE',radius,choose(2.6,.85,'Crown radius'))
    sz = g.math('DIVIDE',h,choose(14.,4.65,'Crown height'))
    yaw = choose(g.rand(0,math.tau,771),g.add(facing,g.rand(-.24,.24,423)),'Upright yaw')
    return g.finish(g.vec(sx,sx,sz),yaw,h)

def make_forest(group, templates, plan):
    g=Graph("Home  •  Procedural woodland", [('Geometry','Geometry')]+[(k,t) for k,t,*_ in KNOBS]
            + [('Survey points','Bool')],[('Geometry','Geometry')])
    settings = dict(zip([k for k,*_ in KNOBS],PLANS[plan],strict=True))
    for name,kind,lo,hi,help_text in KNOBS:
        item = next(s for s in g.tree.interface.items_tree if s.name==name)
        item.min_value, item.max_value, item.default_value, item.description = lo,hi,settings[name],help_text
    source = bpy.data.collections.new("08   Tree models • linked")
    bpy.context.scene.collection.children.link(source)
    for key, mesh in templates.items():
        obj = bpy.data.objects.new('Model • '+key, mesh)
        source.objects.link(obj)
        obj.hide_set(True)
        obj.hide_render = True
    host = bpy.data.objects.new(HOST, bpy.data.meshes.new("Woodland controller"))
    group.objects.link(host)
    host['preset'] = plan
    p = g.inputs
    land = g.obj('Terrain')['Geometry']
    river = g.obj('River')['Geometry']
    door = g.obj('Door')['Location']
    points = g.node('GeometryNodeDistributePointsOnFaces','Sample the actual ground',
        {'Mesh':land,'Seed':p['Seed'],'Distance Min':p['Spacing'],'Density Max':.165,'Density Factor':1.},
        distribute_method='POISSON')
    nature = g.use(habitat(),'01   Habitat',river,points.outputs['Normal'],p['Bank setback'],
                   p['Moist belt'],p['Dry density'],p['Slope limit'],p['Tree line'])
    sites = g.use(clearings(),'02   Clearings',door,p['Path half width'],p['Front edge'],
                  p['Near density'],p['Grove size'],p['Patch cutoff'])
    props = g.node('GeometryNodeCollectionInfo','Rocks and bushes',
        {'Collection':bpy.data.collections['03   Foreground']},transform_space='RELATIVE')
    solid = g.node('GeometryNodeRealizeInstances','Obstacle surfaces',{0:props.outputs[0]})
    obstacle = g.node('GeometryNodeProximity','Avoid rock intersections',
        {'Geometry':solid.outputs[0]},target_element='FACES').outputs['Distance']
    weight = g.mul(p['Density'],nature['Habitat'],sites['Weight'],g.math('GREATER_THAN',obstacle,.42))
    accepted = g.math('LESS_THAN',g.rand(0,1,76),weight,'Survival')
    geom = g.node('GeometryNodeSeparateGeometry','Keep viable sites',
                  {0:points.outputs['Points'],1:accepted},domain='POINT').outputs[0]
    growth = g.use(proportions(),'03   Growth',p['Tree height'],nature['Vigour'],sites['Grove'],
                   sites['Near'],sites['Facing'])
    # Capture fields once, before separating by model. These are also the exact
    # values read by the glTF exporter. There is no second scattering algorithm.
    for name,kind,field in [
            ('bank_m','FLOAT',nature['Bank distance']),('slope_deg','FLOAT',nature['Slope degrees']),
            ('height_m','FLOAT',growth['Height']),('near_tree','BOOLEAN',sites['Near']),
            ('tree_yaw','FLOAT',growth['Yaw']),('tree_scale','FLOAT_VECTOR',growth['Scale'])]:
        geom = g.node('GeometryNodeStoreNamedAttribute',name,{0:geom,2:name,3:field},
                      domain='POINT',data_type=kind).outputs[0]
    def attr(k,kind):
        return g.node('GeometryNodeInputNamedAttribute',k,{0:k},data_type=kind).outputs[0]
    survey = g.node('GeometryNodePointsToVertices','Inspection / export',{0:geom}).outputs[0]
    split = g.node('GeometryNodeSeparateGeometry','Near and far',
                   {0:geom,1:attr('near_tree','BOOLEAN')},domain='POINT')
    rot = g.node('FunctionNodeEulerToRotation','Vertical trunks',
                 {0:g.vec(0,0,attr('tree_yaw','FLOAT'))}).outputs[0]
    size = attr('tree_scale','FLOAT_VECTOR')
    join = g.node('GeometryNodeJoinGeometry','All trunks and crowns')
    for i,key in enumerate(SOURCES):
        model = g.obj('Model • '+key,True)['Geometry']
        layer = g.node('GeometryNodeInstanceOnPoints', key, {'Points':split.outputs[i//2],
            'Instance':model,'Rotation':rot,'Scale':size}).outputs[0]
        g.wire(join.inputs[0],layer)
    output = g.node('GeometryNodeSwitch','Inspect attributes',
                    {0:p['Survey points'],1:join.outputs[0],2:survey},input_type='GEOMETRY')
    tree = g.finish(output.outputs[0])
    tree.is_modifier = True
    mod = host.modifiers.new('Woodland  •  '+plan, 'NODES')
    mod.node_group = tree
    bpy.context.view_layer.update()
    return host


def update(host, **params):
    mod = host.modifiers[0]
    for key,value in params.items():
        socket = mod.node_group.interface.items_tree[key]
        mod[socket.identifier] = value
    host.update_tag()
    bpy.context.view_layer.update()


def survey(host):
    update(host,**{'Survey points':True})
    try:
        deps = bpy.context.evaluated_depsgraph_get()
        obj = host.evaluated_get(deps)
        m = obj.data
        def get(key,i):
            return m.attributes[key].data[i].value
        return [dict(position=list(v.co),scale=list(m.attributes['tree_scale'].data[i].vector),
                     yaw=get('tree_yaw',i),near=get('near_tree',i),height=get('height_m',i),
                     slope=get('slope_deg',i),bank=get('bank_m',i)) for i,v in enumerate(m.vertices)]
    finally:
        update(host,**{'Survey points':False})


def export(host, destination, report=None):
    """Bake only for delivery. The saved native scene always keeps the live node graph."""
    destination = Path(destination)
    rows = survey(host)
    count = sum(row['near'] for row in rows)
    print('FOREST',host['preset'],len(rows),'near',count,'far',len(rows)-count,flush=True)
    if report:
        Path(report).write_text(json.dumps(rows,separators=(',',':')),encoding='utf8')
    scene = bpy.context.scene
    sources = [scene.objects['Model • '+name] for name in SOURCES]
    original = [ob for ob in scene.objects if ob not in sources and ob != host]
    staging = bpy.data.collections.new('Temporary glTF batches')
    scene.collection.children.link(staging)
    try:
        for j,key in enumerate(SOURCES):
            parent = bpy.data.objects.new(key+'Instances',None)
            parent["forestPlan"] = host["preset"]
            parent["treeCount"] = count if j<2 else len(rows)-count
            staging.objects.link(parent)
            for i,row in enumerate(rows):
                if row['near'] != (j<2):
                    continue
                ob = bpy.data.objects.new(key+'.%04d'%i,sources[j].data)
                staging.objects.link(ob)
                ob.parent = parent
                ob.location = row['position']
                ob.scale = row['scale']
                ob.rotation_euler.z = row['yaw']
        bpy.context.view_layer.update()
        bake_tree_shadows(scene.objects['Terrain'], staging.objects, rows,
                          destination.with_name(destination.stem + '_shade.png'))
        for ob in original+list(staging.objects):
            ob.hide_set(False)
            ob.select_set(True)
        host.select_set(False)
        bpy.ops.export_scene.gltf(filepath=str(destination),export_format="GLB",use_selection=True,
            export_animations=False,export_extras=True,export_normals=False,export_texcoords=True,
            export_vertex_color="ACTIVE",export_all_vertex_colors=False,export_gpu_instances=True,
            export_cameras=False,export_lights=True)
    finally:
        bpy.data.batch_remove(ids=[*staging.objects,staging])
        for ob in original:
            ob.select_set(False)
        host.select_set(True)
        bpy.context.view_layer.objects.active=host
    return rows
