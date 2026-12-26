"""Build curled stylized hands in Blender coordinates. Dimensions match Ember."""
from math import cos, sin, tau
from mathutils import Vector

def hand(side, grip=False):
    verts, faces = [], []
    # Sweep an elliptical section around each curved centreline.
    def sweep(rows):
        # Round the knuckles without increasing the resolution of the body.
        rows = [rows[0]] + [
            tuple((1-t)*x+t*y for x,y in zip(a,b))
            for a,b in zip(rows,rows[1:]) for t in (.22,.78)
        ] + [rows[-1]]
        n = 12
        start = len(verts)
        pts = [Vector(r[:3]) for r in rows]
        u = Vector((1,0,0))
        for j, (p,row) in enumerate(zip(pts,rows)):
            tangent = (pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
            v = tangent.cross(u).normalized()
            u = v.cross(tangent).normalized()
            for k in range(n):
                t = tau*k/n
                q = p + u*row[3]*cos(t) + v*row[-1]*sin(t)
                verts.append(q)
                if j:
                    a=start+(j-1)*n+k
                    b=start+(j-1)*n+(k+1)%n
                    faces.append((a,b,b+n,a+n))
        faces.extend([tuple(reversed(range(start,start+n))),tuple(range(len(verts)-n,len(verts)))])
    if grip:
        # Local origin is the centre of the 32 mm handlebar.
        sweep([(0,.22,.14,.10,.08),(0,.15,.12,.13,.095),(0,.065,.112,.158,.078),
               (0,-.042,.115,.17,.067),(0,-.106,.088,.143,.05)])
        for i,x in enumerate([-.119,-.038,.043,.118]):
            r=[.045,.046,.043,.037][i]
            sweep([(x,-.064,.11,r),(x,-.115,.075,r),(x,-.13,.005,r),
                   (x,-.102,-.066,r*.95),(x,-.046,-.096,r*.84),(x,-.018,-.094,.012)])
        sweep([(-.083,.123,.092,.071),(-.141,.082,.046,.063),(-.157,.052,-.024,.053),
               (-.129,.008,-.075,.044),(-.094,-.015,-.083,.027),(-.082,-.023,-.084,.008)])
    else:
        # Local +Z points down the palm. Curl the raised hand more tightly.
        sweep([(0,0,-.085,.086,.078),(0,0,0,.124,.111),(0,0,.08,.151,.108),
               (0,0,.165,.171,.097),(0,0,.229,.154,.071),(0,.01,.251,.117,.042)])
        for i,x in enumerate([-.119,-.038,.044,.12]):
            r=[.045,.046,.042,.036][i]
            l=[.17,.19,.172,.133][i]
            curl=1 if side>0 else .65
            sweep([(x*.91,-.024,.168,r),(x,-.036,.226,r),
                   (x*1.04,-.027,.22+l*.38,r),(x*1.05,.035*curl,.22+l*.73,r*.94),
                   (x,.115*curl,.22+l*(.78 if side>0 else .96),r*.84),
                   (x*.96,.15*curl,.22+l*(.55 if side>0 else .9),r*.61),
                   (x*.95,.162*curl,.22+l*(.5 if side>0 else .86),.009)])
        sweep([(-.073,.012,.043,.066),(-.133,.008,.102,.068),(-.179,.003,.166,.056),
               (-.196,-.029,.217,.049),(-.176,-.067,.252,.042),(-.15,-.08,.266,.029),(-.134,-.085,.269,.008)])
    if grip:
        axes=[Vector((side,0,0)),Vector((0,1,0)),Vector((0,0,1))]
    else:
        down=Vector((-.55,-.49,-.68) if side>0 else (.26,-.41,-.87)).normalized()
        width=Vector((side,.48 if side>0 else -.35,0))
        depth=width.cross(down).normalized()*side
        axes=[down.cross(depth)*side,depth,down]
    if axes[0].cross(axes[1]).dot(axes[2])<0:
        faces=[tuple(reversed(f)) for f in faces]
    return [axes[0]*p.x+axes[1]*p.y+axes[2]*p.z for p in verts],faces
