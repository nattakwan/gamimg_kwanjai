"""Rear details for the chase camera. Coordinates in Blender model space."""
import bpy as b
from math import pi, sin, cos
from mathutils import Vector

def rebuild(rig):
    for o in list(rig.children):
        if o.name.startswith('Denim back') or (o.name.startswith('Sculpted lock') and min(v.co.y for v in o.data.vertices)>.1):
            b.data.objects.remove(o,do_unlink=True)

    def piece(name,mat,bone,verts,faces):
        mesh=b.data.meshes.new(name)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        for f in mesh.polygons: f.use_smooth=True
        obj=b.data.objects.new(name,mesh)
        b.context.scene.collection.objects.link(obj)
        obj.parent=rig
        mesh.materials.append(b.data.materials[mat])
        obj.vertex_groups.new(name=bone).add(list(range(len(verts))),1,'REPLACE')
        obj.modifiers.new('Rig','ARMATURE').object=rig

    def loft(name,mat,bone,rows,n=24):
        verts=[]; faces=[]
        for j,(x,y,z,w,d) in enumerate(rows):
            for k in range(n):
                a=2*pi*k/n
                verts.append((x+w*cos(a),y+d*sin(a),z))
                if j:
                    i=(j-1)*n+k
                    m=(j-1)*n+(k+1)%n
                    faces.append((i,m,m+n,i+n))
        faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
        piece(name,mat,bone,verts,faces)

    loft('Nape','red','Head',[(0,.31,4.26,.19,.12),(0,.32,4.4,.48,.25),
        (0,.29,4.68,.72,.47),(0,.22,5.02,.823,.637),(0,.18,5.35,.85,.69),(0,.14,5.64,.69,.56)])
    for i in range(-3,4):
        t=i/3
        z=4.16+.31*t*t+.065*(i%2)
        y=.67-.29*t*t
        loft('Swept hair','red','Head',[
            (t*.72-.065,y-.15,z,.009,.008),(t*.7-.035,y-.024,z+.18,.112,.085),
            (t*.65,y+.035,4.86,.196,.158),(t*.57+.1,y+.098,5.24,.22,.175),
            (t*.44+.135,y+.04,5.58,.184,.12),(t*.34+.125,y-.05,5.81,.05,.034)],14)

    def panel(name,mat,rows):
        loft(name,mat,'Spine',[(0,.12,z,w,d) for z,w,d in rows],40)
    panel('Denim back','blue',[(2.99,.53,.244),(3.06,.571,.262),(3.3,.565,.257),
        (3.62,.598,.285),(3.82,.61,.267),(3.94,.49,.209),(4.01,.25,.13)])
    panel('Waistband','navy',[(2.975,.526,.246),(2.997,.552,.259),(3.067,.582,.269)])
    panel('Hem stitching','cuff',[(3.046,.579,.271),(3.06,.583,.272)])
    panel('Yoke seam','cuff',[(3.701,.607,.283),(3.72,.608,.282)])
    panel('Denim collar','navy',[(3.937,.34,.192),(4.051,.356,.206),(4.077,.333,.19)])
    # Lightning embroidery on the back of the racing jacket
    bolt=[(.035,3.638),(-.172,3.373),(-.035,3.373),(-.102,3.157),(.171,3.468),(.026,3.468),(.114,3.638)]
    for size,mat,y in [(1.13,'navy',.409),(1,'gold',.416)]:
        verts=[(x*size,y,3.4+(z-3.4)*size) for x,z in bolt]
        piece('Bolt',mat,'Spine',verts,[(2,1,0),(5,2,0),(6,5,0),(4,3,2),(5,4,2)])
