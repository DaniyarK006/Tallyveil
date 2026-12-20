import bpy, math, os
from mathutils import Vector, Quaternion
from math import pi, sin, cos
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='BLENDER_EEVEE_NEXT'
s.eevee.taa_render_samples=4
s.cycles.samples=8
s.cycles.use_denoising=False
s.render.resolution_x=432
s.render.resolution_y=432
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.frame_start=1
s.frame_end=60
s.render.fps=25
s.render.threads_mode='FIXED'
s.render.threads=8
def metal(name, color, roughness):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=.88;p.inputs['Roughness'].default_value=roughness;return m
gold=metal('Champagne gold',(.72,.39,.10),.26)
bright=metal('Polished rim',(.94,.65,.24),.19)
dark=metal('Brushed field',(.49,.256,.068),.39)
accent=metal('Raised relief',(.87,.53,.17),.27)
root=bpy.data.objects.new('Tallyveil medallion',None);s.collection.objects.link(root)
def attach(o,m):
 o.parent=root;o.data.materials.append(m);return o
def bevel(o,w=.012):
 b=o.modifiers.new('Beveled edge','BEVEL');b.width=w;b.segments=3
 o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
def disc(r,d,z,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=r,depth=d,location=(0,0,z))
 o=attach(bpy.context.object,m);bevel(o)
def ring(r,w,z,m):
 bpy.ops.mesh.primitive_torus_add(major_segments=128,minor_segments=12,major_radius=r,minor_radius=w,location=(0,0,z))
 attach(bpy.context.object,m)
def bar(a,b,w,z,m):
 x,y=(a[0]+b[0])/2,(a[1]+b[1])/2
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 o=bpy.context.object;o.dimensions=(math.dist(a,b),w,.035);o.rotation_euler[2]=math.atan2(b[1]-a[1],b[0]-a[0]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);attach(o,m);bevel(o,.012)
disc(.99,.135,0,gold)
for z in [-.076,.076]:
 disc(.948,.02,z,dark)
 ring(.958,.023,z,bright);ring(.898,.009,z,bright);ring(.704,.014,z,bright)
for sign in [1,-1]:
 zz=sign*.105
 for a,b in [((-.36,.30),(.36,.30)),((0,.30),(0,-.06)),((-.36,.02),(0,-.40)),((0,-.40),(.36,.02))]:
  bar(a,b,.093,zz,accent)
 for i in range(60):
  th=i*2*pi/60
  bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=4,radius=.014,location=(.79*cos(th),.79*sin(th),sign*.093))
  attach(bpy.context.object,bright)
# Mesh of milled ridges around the coin edge (one object).
verts=[];faces=[]
for i in range(120):
 a=i*2*pi/120; a2=a+.010
 for r,z in [(.986,-.057),(.998,-.057),(.998,.057),(.986,.057)]:
  for th in (a,a2): verts.append((r*cos(th),r*sin(th),z))
 k=i*8
 faces += [tuple(k+j for j in f) for f in [(0,1,3,2),(2,3,5,4),(4,5,7,6),(6,7,1,0),(0,2,4,6),(1,7,5,3)]]
mesh=bpy.data.meshes.new('Milled rim');mesh.from_pydata(verts,[],faces);mesh.update()
o=bpy.data.objects.new('Milled rim',mesh);s.collection.objects.link(o);attach(o,bright)
def aim(o,target=(0,0,0)):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,0,5))
cam=bpy.context.object; aim(cam);cam.data.type='ORTHO';cam.data.ortho_scale=2.52;s.camera=cam
def light(loc,energy,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.data.color=color;aim(o)
light((-3,4,5),430,4,(1,.88,.68));light((3,1,4),330,2,(1,.96,.84));light((0,-3,3),150,3,(.74,.78,1));light((-3,2,-4),370,4,(1,.89,.69));light((3,-2,-4),280,3,(1,.88,.66))
s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.21,.18,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.6
s.view_settings.view_transform='AgX'
# Rotation with front/back readable, camera faces the Z axis.
root.rotation_mode='QUATERNION'
for i in range(1,62):
 angle=(i-1)*2*pi/60+.25
 root.rotation_quaternion=Quaternion((1,0,0),.12) @ Quaternion((0,1,0),angle) @ Quaternion((0,0,1),-.07)
 root.keyframe_insert(data_path='rotation_quaternion',frame=i)
for fc in root.animation_data.action.fcurves:
 for k in fc.keyframe_points:k.interpolation='LINEAR'
output=os.path.abspath(os.getenv('TALLYVEIL_RENDER_DIR','medallion-render'))
os.makedirs(output,exist_ok=True)
s.render.filepath=output+'/'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(output,'Tallyveil_Coin.blend'))
bpy.ops.render.render(animation=True)
