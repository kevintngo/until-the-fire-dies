import random,bpy,struct,math
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'art'
bpy.ops.wm.open_mainfile(filepath=str(Path.cwd()/'fire-cache/Hearth.blend'))
bpy.context.scene.frame_set(1)
r=random.Random(2043)
def V(p):return Vector((p[0],-p[2],p[1]))
pieces=[]
mat=bpy.data.materials.new('Ember black')
mat.diffuse_color=(.076,.032,.012,1)
vtx=[]
idx=[]
def log(a,b,R,name):
 start,end=V(a),V(b)
 axis=(end-start).normalized()
 U=axis.cross(Vector((0,0,1))).normalized()
 W=axis.cross(U).normalized()
 pts=[]
 coords=[]
 faces=[]
 rows=19
 N=32
 nr=[r.uniform(.855,1.13) for _ in range(N)]
 slopes=[r.uniform(-.044,.031) for _ in range(N)]
 fissures=[r.randrange(N) for _ in range(6)]
 for i in range(rows):
  f=i/(rows-1)
  middle=start.lerp(end,f)+W*R*.233*sin(f*pi)+U*R*.087*sin(f*pi*2)
  for j in range(N+1):
   k=j%N
   t=2*pi*j/N+.061*sin(f*8+.32*k)
   radius=R*(nr[k]+.036*sin(i*.91+k*2.19)+.042*cos(t*4+i*.531))
   if k in fissures:radius*=.808
   if i in (0,rows-1):radius*=.871
   if k==0 and j==N:p=pts[-N]
   else:p=middle+(U*cos(t)+W*sin(t))*radius+axis*(r.uniform(-.009,.009)+(slopes[k] if i in [0,rows-1] else 0))
   pts.append(p);coords.append((j/N,f,17))
   if j*i:
    h=len(pts)-1
    faces.append((h-N-2,h-N-1,h,h-1))
 for end in [0,1]:
  k=len(pts)
  q=end*(rows-1)*(N+1)
  pts.append(sum(pts[q:q+N],Vector())/N+axis*.014*(1-2*end))
  coords.append((.5,.5,18))
  for j in range(N):
   t=2*pi*j/N
   pts.append(pts[q+j]);coords.append((.5+.48*cos(t),.5+.48*sin(t),18))
   faces.append((k,k+1+j,k+1+((j+1)%N))[::end*2-1])
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(pts,[],faces);mesh.update()
 mesh.materials.append(mat)
 uv=mesh.uv_layers.new()
 for l in mesh.loops:uv.data[l.index].uv=coords[l.vertex_index][:2]
 for p in mesh.polygons:p.use_smooth=True
 obj=bpy.data.objects.new(name,mesh)
 bpy.context.collection.objects.link(obj)
 off=len(vtx)
 for q in mesh.vertices:
  x,y,z=q.co;nx,ny,nz=q.normal;u,v,k=coords[q.index]
  vtx.append(struct.pack('<hhhbbbxHHH',*(round(w*10000) for w in [x,z,-y]),*(round(w*127) for w in [nx,nz,-ny]),round(u*65535),round(v*65535),k))
 mesh.calc_loop_triangles()
 for tri in mesh.loop_triangles:idx.extend(off+i for i in tri.vertices)
for i,(a,b,radius) in enumerate([
 ((-.593,.181,-.335),(.547,.186,-.412),.096),
 ((-.611,.182,.38),(.582,.187,.296),.124),
 ((-.429,.328,-.548),(-.249,.411,.584),.101),
 ((.352,.369,-.531),(.299,.374,.614),.126),
 ((-.932,.164,.14),(.396,.618,-.211),.115),
 ((.828,.139,.17),(-.263,.607,.217),.111),
 ((.13,.129,-.742),(.04,.767,.343),.094),
 ((-.424,.128,.654),(.197,.69,.026),.081)
]):
 log(a,b,radius,f'Charred pine {i+1:02}')
header=struct.pack('<12sII',b'fuel',len(vtx),len(idx))
(out/'fuelmesh.bin').write_bytes(header+b''.join(vtx)+struct.pack('<'+'H'*len(idx),*idx))
for o in bpy.context.scene.objects:
 for m in o.modifiers:
  if m.type=='FLUID' and m.fluid_type=='DOMAIN':m.domain_settings.cache_directory='//cache'
bpy.ops.wm.save_as_mainfile(filepath=str(out.parent/'blender'/'Hearth.blend'),compress=True,relative_remap=False)
