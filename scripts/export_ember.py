"""Run Blender -b Ember.blend -P scripts/export_ember.py from the game root."""
import bpy as b
from mathutils import Vector
import os, sys
sys.path.insert(0,os.path.dirname(__file__))
from ember_hands import hand
from ember_back import rebuild
rig=b.data.objects['Ember']
rebuild(rig)
skin=b.data.materials['skin']
for side,suffix in [(1,'L'),(-1,'R')]:
    joint='Hand.'+suffix
    for old in list(rig.children):
        if old.vertex_groups.get(joint): b.data.objects.remove(old,do_unlink=True)
    points,polys=hand(side)
    data=b.data.meshes.new(joint)
    data.from_pydata(points,[],polys)
    data.update()
    for face in data.polygons: face.use_smooth=True
    obj=b.data.objects.new('Curled '+joint,data)
    b.context.scene.collection.objects.link(obj)
    obj.parent=rig
    obj.location=rig.data.bones[joint].head_local
    data.materials.append(skin)
    obj.vertex_groups.new(name=joint).add(list(range(len(points))),1,'REPLACE')
    obj.modifiers.new('Rig','ARMATURE').object=rig
b.context.view_layer.update()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Model_bike3d/Ember-cyclist.blend'),copy=True)
b.context.scene.render.filepath=os.path.abspath('public/models/ember-preview.png')
b.ops.render.render(write_still=True)
b.ops.object.select_all(action='DESELECT')
parts=[]
for bone in [*rig.data.bones, None]:
    name=bone.name.replace('.','_') if bone else 'Standing'
    verts=[]; faces=[]; colors=[]
    if name.startswith('Hand'):
        points,faces=hand(1 if name.endswith('L') else -1,True)
        verts=[p*.268 for p in points]
        colors=[tuple(skin.diffuse_color)]*len(points)
    for obj in ([] if verts else rig.children):
        if not bone and obj.name.startswith('Bolt'): continue
        if bone and obj.vertex_groups.get(bone.name) is None: continue
        offset=len(verts)
        for v in obj.data.vertices:
            p=obj.matrix_world @ v.co
            if not bone: p*=.27
            elif name=='Head': p=(p-Vector((0,0,4.37)))*.235
            elif name=='Spine': p=(p-Vector((0,0,2.64)))*.335
            elif name=='Hips': p=(p-Vector((0,0,2.57)))*.33
            elif name.startswith('Foot'):
                p=(p-Vector((bone.head_local.x,bone.head_local.y-.17,0)))*.19
            else:
                axis=bone.tail_local-bone.head_local
                p=axis.rotation_difference(Vector((0,0,1))) @ (p-bone.head_local)
                p.x*=.268
                p.y*=.268
                p.z=p.z/axis.length-.5
            verts.append(p)
            colors.append(tuple(obj.active_material.diffuse_color))
        faces.extend([tuple(offset+i for i in f.vertices) for f in obj.data.polygons])
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    for item,c in zip(attr.data,colors): item.color=c
    for poly in mesh.polygons: poly.use_smooth=True
    part=b.data.objects.new(name,mesh)
    b.context.scene.collection.objects.link(part)
    if name!='Spine':
        mod=part.modifiers.new('Web','DECIMATE')
        mod.ratio=.65 if name.startswith('Hand') else .52 if name=='Head' else .24
        if not bone:
            # Join the intact emblem after simplifying the standing mesh.
            b.context.view_layer.objects.active=part
            b.ops.object.modifier_apply(modifier=mod.name)
            import bmesh
            bm=bmesh.new()
            bm.from_mesh(mesh)
            color=bm.verts.layers.color.get('Color')
            for badge in rig.children:
                if not badge.name.startswith('Bolt'): continue
                points=[bm.verts.new((badge.matrix_world @ v.co)*.27) for v in badge.data.vertices]
                for v in points: v[color]=tuple(badge.active_material.diffuse_color)
                for f in badge.data.polygons: bm.faces.new([points[i] for i in f.vertices])
            bm.to_mesh(mesh)
            bm.free()
    parts.append(part)
standing=parts.pop()
standing.select_set(True)
b.ops.export_scene.gltf(filepath=os.path.abspath('public/models/ember-standing.glb'),use_selection=True,export_apply=True,export_materials='NONE',export_vertex_color='ACTIVE',export_animations=False)
standing.select_set(False)
for part in parts: part.select_set(True)
b.ops.export_scene.gltf(filepath=os.path.abspath('public/models/ember-rider.glb'),use_selection=True,export_apply=True,export_materials='NONE',export_vertex_color='ACTIVE',export_animations=False)
