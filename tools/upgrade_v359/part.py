# part.py out.png : the A5 ASTRAL's upgrade part (assets/ui/upgrades/a5_astral_part.webp is this, trimmed, at 320 px): a dark metal hex frame round a galaxy crystal
import bpy, math, os, sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')+os.sep
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=96; S.cycles.use_denoising=True
S.render.resolution_x=S.render.resolution_y=512; S.render.film_transparent=True; S.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.4,.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=.5
def mat(n,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m,b
metal,_=mat('metal',Base_Color=(.07,.07,.12,1),Metallic=1,Roughness=.32)
trim,_=mat('trim',Base_Color=(.75,.62,.95,1),Metallic=1,Roughness=.18)
gem,b=mat('gem',Roughness=.38,Coat_Weight=0)
t=gem.node_tree; im=t.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(R+'assets/textures/camos370/astral.webp'); im.projection='BOX'; im.projection_blend=.2
c=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.75,.75,.75); mp.inputs['Location'].default_value=(.2,.15,.55)
t.links.new(c.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],im.inputs[0]); g=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Object'],g.inputs[0]); r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.12; e[0].color=(.03,.30,.95,1); e[1].position=.88; e[1].color=(.62,.10,.85,1); e.new(.5).color=(.20,.06,.75,1)
mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.6; mr.inputs[2].default_value=.6; t.links.new(g.outputs['Y'],mr.inputs[0]); t.links.new(mr.outputs[0],r.inputs[0])
ad=t.nodes.new('ShaderNodeMix'); ad.data_type='RGBA'; ad.blend_type='ADD'; ad.inputs[0].default_value=1; t.links.new(r.outputs[0],ad.inputs[6]); t.links.new(im.outputs[0],ad.inputs[7]); t.links.new(ad.outputs[2],b.inputs['Emission Color']); b.inputs['Base Color'].default_value=(.05,.02,.12,1); b.inputs['Emission Strength'].default_value=.95
def glow(n,col,s): m,b=mat(n); b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=s; return m
def add(o,m,bev=0,smooth=False):
    o=bpy.context.object; o.data.materials.append(m)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    if smooth: bpy.ops.object.shade_smooth()
    return o
def ring(r1,r2,d,m,bev,z=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=r1,depth=d,location=(0,0,z)); o=bpy.context.object
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=r2,depth=d*2,location=(0,0,z)); k=bpy.context.object
    q=o.modifiers.new('c','BOOLEAN'); q.operation='DIFFERENCE'; q.object=k; k.hide_render=True; o.data.materials.append(m); q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
ring(1.0,.80,.34,metal,.03); ring(.83,.76,.42,trim,.012)
for i in range(6):   # lugs on the corners, a lit slot in each side
    a=math.radians(60*i); bpy.ops.mesh.primitive_cube_add(size=1,location=(math.cos(a)*.93,math.sin(a)*.93,0),rotation=(0,0,a)); o=bpy.context.object; o.scale=(.20,.30,.46); add(o,metal,.03)
    a+=math.radians(30); bpy.ops.mesh.primitive_cube_add(size=1,location=(math.cos(a)*.785,math.sin(a)*.785,.18),rotation=(0,0,a)); o=bpy.context.object; o.scale=(.035,.34,.03); add(o,glow('slot%d'%i,(.10,.45,1) if i%2 else (.55,.12,1),1.0))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.70,rotation=(.5,.35,.2)); add(None,gem)
bpy.ops.mesh.primitive_torus_add(major_radius=.93,minor_radius=.02,major_segments=128,rotation=(math.radians(48),math.radians(28),0)); add(None,glow('orbit',(.28,.42,1),1.1))
def light(loc,e,col,s): bpy.ops.object.light_add(type='AREA',location=loc); l=bpy.context.object; l.data.energy=e; l.data.color=col; l.data.size=s; l.rotation_euler=(-l.location).to_track_quat('-Z','Y').to_euler()
light((-3,3,4),260,(1,.95,1),2); light((4,-1,2),200,(.45,.65,1),1.5); light((-2,-4,1.5),260,(.8,.4,1),1.5)
bpy.ops.object.camera_add(location=(0,-2.0,5.2)); k=bpy.context.object; k.rotation_euler=(-k.location).to_track_quat('-Z','Y').to_euler(); k.data.type='ORTHO'; k.data.ortho_scale=2.3; S.camera=k
S.render.filepath=sys.argv[-1]; bpy.ops.render.render(write_still=True)
