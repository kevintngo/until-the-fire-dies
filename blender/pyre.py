import bpy,math,random,numpy as np
from pathlib import Path
from mathutils import Vector
import sys
dest=Path.cwd()/'fire-cache'
dest.mkdir(exist_ok=True)
scene=bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=25
scene.frame_end=112
r=random.Random(30)
def activate(obj):
 bpy.ops.object.select_all(action='DESELECT')
 obj.select_set(True)
 bpy.context.view_layer.objects.active=obj
def fluid(obj,kind):
 m=obj.modifiers.new('Fire','FLUID')
 m.fluid_type=kind
 bpy.context.view_layer.update()
 return m
for j in range(9):
 a=j*math.pi/4
 x,y=math.cos(a)*.405,math.sin(a)*.405
 if j==8:x=y=0
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,y,.31+r.random()*.12))
 obj=bpy.context.object
 obj.name='Coal plume'
 obj.scale=(.17,.093,.067)
 obj.rotation_euler[2]=a
 bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
 m=fluid(obj,'FLOW')
 f=m.flow_settings
 f.flow_type='FIRE'
 f.flow_behavior='INFLOW'
 f.surface_distance=.567
 f.volume_density=1.0
 f.use_initial_velocity=True
 f.velocity_coord=(-x*.572,-y*.572,.969+1.81*r.random())
 for i in range(-j,123,6):
  f.fuel_amount=r.uniform(.28,1.63)*(.93 if j%2==0 else 1.19)
  f.keyframe_insert('fuel_amount',frame=i)
 obj.display_type='WIRE'
 obj.hide_render=True
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,1.47))
domain=bpy.context.object
domain.name='Fire volume'
domain.dimensions=(1.96,1.96,2.94)
bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
mod=fluid(domain,'DOMAIN')
d=mod.domain_settings
d.domain_type='GAS'
d.resolution_max=72
d.cache_type='MODULAR'
d.cache_directory=str(dest/'cache')
d.cache_frame_start=1
d.cache_frame_end=scene.frame_end
d.cache_data_format='UNI'
d.use_adaptive_domain=False
d.time_scale=.927
d.vorticity=.83
d.flame_vorticity=1.62
d.burning_rate=.845
d.flame_smoke=.334
d.flame_max_temp=2.68
d.timesteps_max=3
d.use_collision_border_top=False
for k in ['front','back','left','right']:
 setattr(d,'use_collision_border_'+k,False)
activate(domain)
scene.frame_set(1)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Hearth.blend'))
if 'read' not in sys.argv:
 print('starting bake',flush=True)
 print(bpy.ops.fluid.bake_data(),flush=True)
for j in range(1,scene.frame_end+1):
 scene.frame_set(j)
 bpy.context.view_layer.update()
 domain2=domain.evaluated_get(bpy.context.evaluated_depsgraph_get())
 prop=domain2.modifiers['Fire'].domain_settings
 values=prop.flame_grid
 a=np.empty(len(values),dtype=np.float32)
 values.foreach_get(a)
 if j%10==0:print(j,tuple(prop.domain_resolution),len(a),a.max(),(a>.1).sum(),flush=True)
 a.tofile(dest/f'fire{j:03}.raw')
