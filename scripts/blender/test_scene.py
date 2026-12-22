"""Build a small test assembly in Blender, give it PBR materials and export it as GLB.

Run it through the runner, never by hand:

    node scripts/blender/blender.mjs scripts/blender/test_scene.py -- <out.glb> [<preview.png>]

Next to the GLB it writes <out>.expected.json: every node with its parent, mesh,
material and part id. validate-glb.mjs checks the exported file against it, so the
scene and its check cannot drift apart.

Units: 1 Blender unit = 1 m, as glTF requires. Sizes below are written in mm and
converted with MM.
"""
import bmesh
import bpy
import json
import math
import sys
from pathlib import Path

MM = 0.001

# --- materials ------------------------------------------------------------------
# Metallic/roughness values of real surfaces, in the glTF metallic-roughness model.
# Base colours are linear RGB; metals use measured reflectance (F0) as base colour.
MATERIALS = {
    'steel_machined': {'color': (0.56, 0.57, 0.58), 'metallic': 1.0, 'roughness': 0.32},
    'aluminium_cast': {'color': (0.91, 0.92, 0.92), 'metallic': 1.0, 'roughness': 0.55},
    'brass':          {'color': (0.91, 0.78, 0.42), 'metallic': 1.0, 'roughness': 0.28},
    'paint_blue':     {'color': (0.05, 0.16, 0.42), 'metallic': 0.0, 'roughness': 0.45},
    'rubber_black':   {'color': (0.02, 0.02, 0.02), 'metallic': 0.0, 'roughness': 0.9},
}


def make_material(name, spec):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        mat.use_nodes = True  # node materials are always on from Blender 5.0
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*spec['color'], 1.0)
    bsdf.inputs['Metallic'].default_value = spec['metallic']
    bsdf.inputs['Roughness'].default_value = spec['roughness']
    return mat


# --- geometry ---------------------------------------------------------------------
def mesh_object(name, build, material, parent=None, location=(0, 0, 0), part_id=None):
    """Create an object whose mesh is filled by build(bm); smooth-shaded, sharp above 30 degrees."""
    bm = bmesh.new()
    build(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(30))  # round walls smooth, edges and teeth crisp
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.parent = parent
    if part_id:
        obj['partId'] = part_id
    return obj


def empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.parent = parent
    return obj


def cylinder(radius_mm, length_mm, segments=48):
    def build(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=segments,
                              radius1=radius_mm * MM, radius2=radius_mm * MM, depth=length_mm * MM)
    return build


def tube(r_out_mm, r_in_mm, length_mm, segments=64):
    """Hollow cylinder along Z: outer and inner wall joined by two annular ends."""
    def build(bm):
        h = length_mm * MM / 2
        rings = []
        for r, z in ((r_out_mm, -h), (r_out_mm, h), (r_in_mm, h), (r_in_mm, -h)):
            rings.append([bm.verts.new((r * MM * math.cos(a), r * MM * math.sin(a), z))
                          for a in (2 * math.pi * i / segments for i in range(segments))])
        for k in range(4):
            a, b = rings[k], rings[(k + 1) % 4]
            for i in range(segments):
                j = (i + 1) % segments
                bm.faces.new((a[i], a[j], b[j], b[i]))
    return build


def spur_gear(module_mm, teeth, width_mm, bore_mm):
    """A simple trapezoid-tooth gear (not a true involute: enough to test export)."""
    def build(bm):
        r_tip = module_mm * (teeth + 2) / 2
        r_root = module_mm * (teeth - 2.5) / 2
        pts = []
        for i in range(teeth):
            a0 = 2 * math.pi * i / teeth
            step = 2 * math.pi / teeth
            for frac, r in ((0.0, r_root), (0.2, r_tip), (0.45, r_tip), (0.65, r_root)):
                a = a0 + frac * step
                pts.append((r * math.cos(a), r * math.sin(a)))
        h = width_mm * MM / 2
        seg = len(pts)
        bot = [bm.verts.new((x * MM, y * MM, -h)) for x, y in pts]
        top = [bm.verts.new((x * MM, y * MM, h)) for x, y in pts]
        hole_b = [bm.verts.new((bore_mm / 2 * MM * math.cos(2 * math.pi * i / seg),
                                bore_mm / 2 * MM * math.sin(2 * math.pi * i / seg), -h)) for i in range(seg)]
        hole_t = [bm.verts.new((v.co.x, v.co.y, h)) for v in hole_b]
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((bot[i], bot[j], top[j], top[i]))          # tooth flanks
            bm.faces.new((hole_t[i], hole_t[j], hole_b[j], hole_b[i]))  # bore
            bm.faces.new((top[i], top[j], hole_t[j], hole_t[i]))     # front face
            bm.faces.new((hole_b[i], hole_b[j], bot[j], bot[i]))     # back face
    return build


def hex_bolt(d_mm, length_mm, head_s_mm, head_k_mm):
    """Hex head (across flats s, height k) on a plain shank, axis along Z, head at the top."""
    def build(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=d_mm / 2 * MM, radius2=d_mm / 2 * MM,
                              depth=length_mm * MM, matrix=_translate(0, 0, -length_mm / 2 * MM))
        r_corner = head_s_mm / math.sqrt(3)  # hexagon corner radius from width across flats
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r_corner * MM, radius2=r_corner * MM,
                              depth=head_k_mm * MM, matrix=_translate(0, 0, head_k_mm / 2 * MM))
    return build


def _translate(x, y, z):
    from mathutils import Matrix
    return Matrix.Translation((x, y, z))


# --- scene ------------------------------------------------------------------------
def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {name: make_material(name, spec) for name, spec in MATERIALS.items()}

    root = empty('test_assembly')
    housing = mesh_object('housing', tube(40, 32, 30), mats['aluminium_cast'], root, part_id='housing')
    cover = mesh_object('cover', tube(40, 10, 4), mats['paint_blue'], housing, (0, 0, 17 * MM), 'cover')
    shaft = mesh_object('shaft', cylinder(10, 120), mats['steel_machined'], root, part_id='shaft')
    gear = mesh_object('gear', spur_gear(2, 24, 12, 20), mats['brass'], shaft, (0, 0, -40 * MM), 'gear')
    seal = mesh_object('seal', tube(16, 10, 5), mats['rubber_black'], cover, (0, 0, 4.5 * MM), 'seal')
    bolts = empty('bolts', root)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        b = mesh_object(f'bolt_{i + 1}', hex_bolt(5, 16, 8, 3.5), mats['steel_machined'], bolts,
                        (36 * MM * math.cos(a), 36 * MM * math.sin(a), 19 * MM), f'bolt_m5x16_{i + 1}')
    return [root, housing, cover, shaft, gear, seal, bolts] + [o for o in bpy.data.objects if o.name.startswith('bolt_')]


def expected(objects):
    out = []
    for o in objects:
        entry = {'name': o.name, 'parent': o.parent.name if o.parent else None, 'mesh': o.type == 'MESH'}
        if o.type == 'MESH':
            entry['material'] = o.data.materials[0].name
            entry['partId'] = o.get('partId')
            entry['triangles'] = sum(len(p.vertices) - 2 for p in o.data.polygons)
        out.append(entry)
    return {'nodes': out, 'materials': MATERIALS}


def render_preview(png):
    """Studio render for a human check of the materials; lights and camera are not exported."""
    from mathutils import Vector
    scene = bpy.context.scene
    world = bpy.data.worlds.new('studio')
    scene.world = world
    nodes = world.node_tree.nodes
    bg = next(n for n in nodes if n.type == 'BACKGROUND')
    sky = nodes.new('ShaderNodeTexSky')  # a sky with a horizon gives metals something to reflect
    world.node_tree.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.25
    for name, energy, loc in (('key', 4.0, (0.3, -0.3, 0.4)), ('fill', 1.5, (-0.4, -0.1, 0.2)), ('rim', 3.0, (0.0, 0.4, 0.3))):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        light.data.energy = energy
        light.location = loc
        light.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(light)
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    cam.location = (0.16, -0.2, 0.13)
    cam.rotation_euler = (Vector((0, 0, -0.01)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 50
    scene.collection.objects.link(cam)
    scene.camera = cam
    for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT', 'CYCLES'):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    scene.render.resolution_x, scene.render.resolution_y = 960, 720
    scene.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', png, scene.render.engine)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if not argv:
        raise SystemExit('usage: test_scene.py -- <out.glb> [<preview.png>]')
    glb = Path(argv[0]).resolve()
    glb.parent.mkdir(parents=True, exist_ok=True)
    objects = build_scene()
    bpy.ops.export_scene.gltf(
        filepath=str(glb), export_format='GLB', export_yup=True, export_apply=True,
        export_extras=True, export_materials='EXPORT', export_cameras=False, export_lights=False,
    )
    glb.with_suffix('.expected.json').write_text(json.dumps(expected(objects), indent=2), encoding='utf8')
    print('EXPORTED', glb, glb.stat().st_size, 'bytes')
    if len(argv) > 1:
        render_preview(Path(argv[1]).resolve())


main()
