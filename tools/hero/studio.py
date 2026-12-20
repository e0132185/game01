"""Blender 4.3. See README.md for the two commands."""
import json
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector

mode, reference, dest = sys.argv[sys.argv.index('--') + 1:]
base = json.loads(Path(reference).read_text())
scale = base['scale']
parts = base['parts']
if Path(dest).exists():
    raise FileExistsError(dest)


def triples(a):
    return zip(a[::3], a[1::3], a[2::3])


def xyz(v):
    x, y, z = v
    return Vector((x, -z, y)) * scale


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene['source_sha'] = base['sha']
    material = bpy.data.materials.new('Hero | vertex colors')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Color'
    color.location = (-260, 230)
    material.node_tree.links.new(color.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
    for p in parts:
        name = p['name']
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([xyz(v) for v in triples(p['vertices'])], [], list(triples(p['faces'])))
        mesh.update()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        attr = mesh.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='POINT')
        attr.data.foreach_set('color', [c for rgb in triples(p['colors']) for c in (*rgb, 1)])
        mesh.materials.append(material)
        ob = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(ob)
        if p['parent']:
            ob.parent = bpy.data.objects[p['parent']]
        ob.location = xyz(p['pivot'])
        ob.rotation_euler.y = -p['rotation']
        ob.shape_key_add(name='Basis')
        for i, offsets in enumerate(p['shapes']):
            key = ob.shape_key_add(name=('Blink', 'Focus')[i] if name == 'head' else f'Wave {i+1}')
            for v, delta in zip(key.data, triples(offsets)):
                v.co += xyz(delta)
        ob.shape_key_add(name='Sculpt').value = 1
        ob.active_shape_key_index = len(mesh.shape_keys.key_blocks) - 1
    for name, pos, h, width in [('Front', (0,-5,1),1,2.28), ('Back',(0,5,1),1,2.28),
                                ('Profile',(5,0,1),1,2.28), ('Face',(0,-4,1.74),1.74,.59)]:
        cam = bpy.data.cameras.new(name)
        cam.type = 'ORTHO'
        cam.ortho_scale = width
        ob = bpy.data.objects.new(name, cam)
        scene.collection.objects.link(ob)
        ob.location = pos
        ob.rotation_euler = (Vector((0,0,h))-ob.location).to_track_quat('-Z','Y').to_euler()
        ob.hide_set(True)
    scene.camera = bpy.data.objects['Front']
    scene.render.engine = 'CYCLES'
    scene.cycles.use_denoising = False
    scene.cycles.samples = 16
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.color = (.46,.47,.52)
    for pos, watts in [((-3,-4,5),420),((2,2,4),320)]:
        light = bpy.data.lights.new('Softbox','AREA')
        light.energy, light.shape, light.size = watts, 'DISK', 4
        ob = bpy.data.objects.new('Softbox',light)
        scene.collection.objects.link(ob)
        ob.location = pos
        ob.rotation_euler = (Vector((0,0,1))-ob.location).to_track_quat('-Z','Y').to_euler()
        ob.hide_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects['head']
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            v = area.spaces.active
            v.shading.color_type = 'VERTEX'
            v.overlay.show_overlays = False
            v.region_3d.view_perspective = 'CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(dest).resolve()), compress=True)


def export():
    if bpy.context.scene.get('source_sha') != base['sha']:
        raise ValueError('Wrong reference file')
    edits = {}
    for p in parts:
        ob = bpy.data.objects[p['name']]
        mesh = ob.data
        if (len(mesh.vertices)*3 != len(p['vertices']) or
                [loop.vertex_index for loop in mesh.loops] != p['faces']):
            raise ValueError('Topology changed: ' + ob.name)
        keys = mesh.shape_keys.key_blocks
        changes = []
        for i, orig in enumerate(triples(p['vertices'])):
            start = keys['Basis'].data[i].co
            if (start - xyz(orig)).length > 1e-6:
                raise ValueError('Edit Sculpt, not Basis: ' + ob.name)
            delta = keys['Sculpt'].data[i].co - start
            if delta.length > 1e-7:
                changes.append([i, *[round(x / scale, 5) for x in (delta.x, delta.z, -delta.y)]])
        if changes:
            edits[ob.name] = changes
    with open(dest, 'x') as out:
        json.dump(dict(sha=base['sha'], edits=edits), out, allow_nan=False)


{'build': build, 'export': export}[mode]()
