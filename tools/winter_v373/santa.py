# The sleigh in the winter sky (v373): python -I santa.py <elk.glb> <sleigh.glb> <out dir> [frames] -> assets/textures/winter/santa.webp
# Both models by UlissesVinicios (CC BY, see the credits). Eight frames of the run, side view, two columns by four rows.
import bpy,sys,os,math
import numpy as np
from mathutils import Vector,Matrix
elk,sleigh,out=sys.argv[1:4];only=[int(v) for v in sys.argv[4].split(',')] if len(sys.argv)>4 else range(8)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;D=bpy.data
bpy.ops.import_scene.gltf(filepath=sleigh);DEER={'Material.027','Material.028','Material.029','Material.030','Material.031'};SANTA=('base_animacao','BOOTS','Circle.008','Circle.009','Cube.013','PERSONAGEM')
bpy.context.view_layer.update()
hand=Vector((0,.05,.62))
for o in [o for o in S.objects if o.type=='MESH']:
    if o.data.materials[0].name in DEER:D.objects.remove(o);continue
    if o.name.startswith(SANTA):
        w=o.matrix_world.copy();o.parent=None;o.matrix_world=Matrix.Translation((0,.42,.22))@Matrix.Scale(1.18,4)@Matrix.Rotation(math.radians(-70),4,'Z')@Matrix.Translation((-.91,-.56,0))@w
def glow(m,c,k):
    b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=k
for m in D.materials:
    b=m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
    if b and m.name in('Material.001','Material.026','Material.006'):b.inputs[0].default_value=(.55,.02,.02,1)
    if b and m.name in('Material','Material.004','Material.021','Material.022'):b.inputs[0].default_value=(.85,.85,.88,1)
glow(D.materials['Material.005'],(1,.62,.25),9);glow(D.materials['Material.002'],(1,.55,.12),.35)
base=set(D.objects);bpy.ops.import_scene.gltf(filepath=elk);new=[o for o in D.objects if o not in base];act=D.actions[0]
for o in [o for o in new if o.name.startswith('Icosphere')]:new.remove(o);D.objects.remove(o)# only the picture of a bone
for m in {m for o in new if o.type=='MESH' for m in o.data.materials}:
    c=m.node_tree.nodes['Principled BSDF'].inputs[0].default_value;print('elk',m.name,[round(v,2) for v in c])
    if c[0]>.5 and c[1]<.3:c[0],c[1],c[2]=.24,.115,.05
top=[o for o in new if o.parent is None]
def copy(phase):# a whole linked copy with a phase of its own
    mp={}
    for o in new:n=o.copy();mp[o]=n;S.collection.objects.link(n)
    for o,n in mp.items():
        if o.parent:n.parent=mp[o.parent];n.matrix_parent_inverse=o.matrix_parent_inverse.copy()
        for m in n.modifiers:
            if m.type=='ARMATURE':m.object=mp.get(m.object,m.object)
        n.animation_data_clear()
        if n.type=='ARMATURE':
            a=act.copy();ad=n.animation_data_create();t=ad.nla_tracks.new();s=t.strips.new('run',-32,a);s.repeat=8
            if a.slots:s.action_slot=a.slots[0]
            s.frame_start+=phase;s.frame_end+=phase
    return [mp[o] for o in top]
K=.50;rows=[-1.75,-3.55,-5.35];
for r,y in enumerate(rows):
    for sx in(-1,1):
        e=D.objects.new('deer',None);S.collection.objects.link(e);e.location=(sx*.42,y,-.62+.06*r);e.scale=(K,)*3
        for t in copy(r*4+(2 if sx>0 else 0)):t.parent=e
for o in new:o.hide_render=True;o.hide_viewport=True
# reins and lantern light
def rope(pts,r,c):
    cu=D.curves.new('rope','CURVE');cu.dimensions='3D';cu.bevel_depth=r;s=cu.splines.new('NURBS');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_endpoint_u=True;s.order_u=3;m=D.materials.new('rope');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(*c,1);cu.materials.append(m);S.collection.objects.link(D.objects.new('rope',cu))
for s in(-1,1):rope([hand+Vector((s*.1,0,.0)),(s*.3,-1.3,.52),(s*.42,-3.2,.42),(s*.42,-5.4,.5)],.012,(.30,.05,.02));rope([(s*.3,-.5,.1),(s*.35,-2.4,.12),(s*.35,-5.0,.2)],.014,(.18,.08,.03))
def light(t,loc,e,c,size=1,to=(0,-1.5,.2)):
    l=D.lights.new(t,t);l.energy=e;l.color=c
    if t=='AREA':l.size=size
    o=D.objects.new(t,l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
light('AREA',(5,-6,6),900,(.72,.84,1),5);light('AREA',(-5,0,4),700,(.55,.7,1),4);light('AREA',(4,3,.5),160,(1,.7,.4),2);light('POINT',(.6,-6.6,.6),14,(1,.62,.25))
W=D.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.10,.15,.24,1)
cam=D.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=8.8;co=D.objects.new('c',cam);S.collection.objects.link(co);co.location=(12,-2.55,2.2);co.rotation_euler=(Vector((0,-2.55,.36))-co.location).to_track_quat('-Z','Y').to_euler();S.camera=co
R=S.render;R.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=48;S.cycles.use_denoising=True;R.film_transparent=True;R.resolution_x,R.resolution_y=1024,256;R.image_settings.file_format='PNG';R.image_settings.color_mode='RGBA';S.view_settings.view_transform='Standard';S.view_settings.exposure=.35
os.makedirs(out,exist_ok=True)
for i in only:S.frame_set(i*2);R.filepath=f'{out}/{i}.png';bpy.ops.render.render(write_still=True)
if len(only)==8:
    from PIL import Image
    A=Image.new('RGBA',(1024,512))
    for i in range(8):A.paste(Image.open(f'{out}/{i}.png').resize((512,128),Image.LANCZOS),((i%2)*512,(i//2)*128))
    A.save(os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/winter/santa.webp',quality=86,method=6)
