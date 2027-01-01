# <python with bpy> trim.py <folder of Poly Haven scans, 2K, CC0: fine, rust, slate, paint, beam> <out folder> [pixels] : the sheet all window
# frames, shutters, doors, mouldings, pipes and signs of B-Day share. Modelled in Blender as high detail, 4 x 4 m, and looked at from straight
# above: colour, relief, shade and gloss. kit3d.REG says where each piece lies.
import bpy,sys,os,math,numpy as np
from PIL import Image
W,OUT=sys.argv[1:3];N=int(sys.argv[3]) if len(sys.argv)>3 else 2048;R=np.random.default_rng(423)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=24;S.cycles.use_denoising=False;S.render.resolution_x=S.render.resolution_y=N;S.render.resolution_percentage=100
VL=S.view_layers[0];VL.use_pass_normal=True;VL.use_pass_ambient_occlusion=True
for n,t in(('alb','COLOR'),('rough','VALUE')):a=VL.aovs.add();a.name=n;a.type=t
def img(k,p,data):i=bpy.data.images.load(f'{W}/{k}_{p}.jpg',check_existing=True);i.colorspace_settings.name='Non-Color' if data else 'sRGB';return i
def mat(name,scan,size,tint=(1,1,1),sat=1.,gain=1.,bump=.4,rough=None,metal=False,dirt=.0,dark=(.03,.027,.024),turn=False,flat=None):
    """a scanned surface laid on in world metres; flat: one colour painted over it, showing the scan where the paint is gone"""
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;L=m.node_tree.links;new=lambda t,**k:[setattr(q:=n.new(t),a,v) for a,v in k.items()] and q or n.new(t)
    g=n.new('ShaderNodeNewGeometry');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/size,)*3
    if turn:mp.inputs['Rotation'].default_value=(0,0,math.pi/2)
    L.new(g.outputs['Position'],mp.inputs[0])
    def tex(p,data):t=n.new('ShaderNodeTexImage');t.image=img(scan,p,data);L.new(mp.outputs[0],t.inputs[0]);return t
    d=tex('Diffuse',False);h=n.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;h.inputs['Value'].default_value=gain;L.new(d.outputs[0],h.inputs['Color'])
    mul=n.new('ShaderNodeMix');mul.data_type='RGBA';mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;L.new(h.outputs[0],mul.inputs[6]);mul.inputs[7].default_value=(*tint,1);col=mul.outputs[2]
    if flat: # old paint: brushed along the boards, flaked off in long patches down to grey wood
        z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=7;z.inputs['Detail'].default_value=9;z.inputs['Roughness'].default_value=.68;st=n.new('ShaderNodeMapping');st.inputs['Scale'].default_value=(1,.22,1) if not turn else (.22,1,1);L.new(g.outputs['Position'],st.inputs[0]);L.new(st.outputs[0],z.inputs['Vector'])
        r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.60;r.inputs[2].default_value=.64;r.inputs[3].default_value=0;r.inputs[4].default_value=.85;L.new(z.outputs[0],r.inputs[0])
        bw=n.new('ShaderNodeRGBToBW');L.new(d.outputs[0],bw.inputs[0]);v=n.new('ShaderNodeMapRange');v.inputs[1].default_value=.03;v.inputs[2].default_value=.35;v.inputs[3].default_value=.72;v.inputs[4].default_value=1.12;L.new(bw.outputs[0],v.inputs[0])
        f=n.new('ShaderNodeMix');f.data_type='RGBA';f.blend_type='MULTIPLY';f.inputs[0].default_value=1;f.inputs[6].default_value=(*flat,1);L.new(v.outputs[0],f.inputs[7])
        x=n.new('ShaderNodeMix');x.data_type='RGBA';L.new(r.outputs[0],x.inputs[0]);L.new(f.outputs[2],x.inputs[6]);L.new(col,x.inputs[7]);col=x.outputs[2]
    if dirt: # dirt gathers in the corners and in broad stains
        a=n.new('ShaderNodeAmbientOcclusion');a.inputs['Distance'].default_value=.07;a.samples=8;z=n.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=2.3;z.inputs['Detail'].default_value=6;L.new(g.outputs['Position'],z.inputs['Vector'])
        r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.75;r.inputs[3].default_value=0;r.inputs[4].default_value=dirt*.6;L.new(z.outputs[0],r.inputs[0]);i=n.new('ShaderNodeMath');i.operation='SUBTRACT';i.inputs[0].default_value=1;L.new(a.outputs['AO'],i.inputs[1]);q=n.new('ShaderNodeMath');q.operation='MULTIPLY_ADD';q.inputs[1].default_value=dirt*1.5;L.new(i.outputs[0],q.inputs[0]);L.new(r.outputs[0],q.inputs[2]);q.use_clamp=True
        x=n.new('ShaderNodeMix');x.data_type='RGBA';L.new(q.outputs[0],x.inputs[0]);L.new(col,x.inputs[6]);x.inputs[7].default_value=(*dark,1);col=x.outputs[2]
    ao=n.new('ShaderNodeOutputAOV');ao.aov_name='alb';L.new(col,ao.inputs['Color'])
    ro=n.new('ShaderNodeOutputAOV');ro.aov_name='rough'
    if rough is None:sp=n.new('ShaderNodeSeparateColor');L.new(tex('arm',True).outputs[0],sp.inputs[0]);L.new(sp.outputs[1],ro.inputs['Value'])
    else:ro.inputs['Value'].default_value=rough
    b=n['Principled BSDF'];L.new(col,b.inputs['Base Color'])
    if bump:bu=n.new('ShaderNodeBump');bu.inputs['Strength'].default_value=1;bu.inputs['Distance'].default_value=.012*bump;L.new(tex('Displacement',True).outputs[0],bu.inputs['Height']);L.new(bu.outputs[0],b.inputs['Normal'])
    return m
M=dict(stone=mat('stone','fine',1.5,(1.02,.97,.88),.5,1.45,.45,dirt=.28),soot=mat('soot','fine',1.5,(.62,.58,.54),.5,1.1,.6,dirt=.85,dark=(.012,.011,.010)),
 paint=mat('paint','beam',1.,(.95,.92,.88),.45,1.0,.6,turn=True,rough=.6,flat=(.46,.44,.38),dirt=.3),shut=mat('shut','beam',1.,(.95,.92,.88),.45,1.0,.6,turn=True,rough=.6,flat=(.15,.21,.205),dirt=.45),door=mat('door','beam',1.,(.95,.92,.88),.45,1.0,.6,turn=True,rough=.6,flat=(.055,.10,.085),dirt=.5),
 iron=mat('iron','rust',1.35,(.30,.27,.26),.5,.55,.5,rough=.62,dirt=.4),zinc=mat('zinc','rust',1.35,(.60,.68,.76),.12,1.3,.25,rough=.5,dirt=.35),glass=mat('glass','fine',1.5,(.16,.20,.23),.2,.32,0,rough=.12,dirt=.5,dark=(.05,.05,.047)),
 dark=mat('dark','beam',1.,(.5,.47,.45),.4,.25,.4,dirt=.5),wood=mat('wood','beam',1.,(.95,.92,.88),.55,.95,.7,dirt=.35,turn=True),red=mat('red','beam',1.,(.95,.92,.88),.45,1.,.4,turn=True,rough=.55,flat=(.20,.022,.014),dirt=.4),navy=mat('navy','beam',1.,(.95,.92,.88),.45,1.,.4,turn=True,rough=.55,flat=(.018,.040,.075),dirt=.4),gold=mat('gold','beam',1.,(1,.9,.7),.5,1.4,.1,rough=.5,flat=(.62,.43,.16),dirt=.2),cream=mat('cream','beam',1.,(.95,.92,.88),.45,1.,.3,turn=True,rough=.6,flat=(.58,.50,.36),dirt=.3))
C=S.collection
def box(x0,x1,y0,y1,z0,z1,m,bev=.006,rx=0,ry=0,rz=0):
    me=bpy.data.meshes.new('b');c=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);s=(x1-x0,y1-y0,z1-z0);v=[((i&1)-.5,(i>>1&1)-.5,(i>>2&1)-.5) for i in range(8)];me.from_pydata([(a*s[0],b*s[1],d*s[2]) for a,b,d in v],[],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]);o=bpy.data.objects.new('b',me);o.location=c;o.rotation_euler=(rx,ry,rz);C.objects.link(o);me.materials.append(M[m])
    if bev:q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=3;me.polygons.foreach_set('use_smooth',[True]*6);o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def text(s,x,y,h,m,font='/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',wide=1.):
    t=bpy.data.curves.new('t','FONT');t.body=s;t.font=bpy.data.fonts.load(font,check_existing=True);t.size=h*1.35;t.align_x='CENTER';t.align_y='CENTER';t.extrude=.006;t.bevel_depth=.003;o=bpy.data.objects.new('t',t);o.location=(x,y,.03);o.scale=(wide,1,1);C.objects.link(o);t.materials.append(M[m])
box(-.1,4.1,-.1,4.1,-.10,-.05,'dark',0)
box(0,2,1.2,3.2,-.05,0,'stone',0);box(0,2,0,1.2,-.05,0,'soot',0)
for i in range(7):box(2+i/7+.002,2+(i+1)/7-.002,2.2,3.2,-.05,R.uniform(-.004,.002),'paint',.004)
box(3,3.5,2.7,3.2,-.05,0,'iron',0);box(3,3.5,2.2,2.7,-.05,0,'glass',0)
for a,b in((3.5,3.75),(3.75,4.)):box(a+.004,b-.004,2.2,3.2,-.05,0,'zinc',.012)
# a door leaf: stiles, rails, three sunk panels with raised fields, a lock plate
def leaf(x0,x1,y0,y1,rails,m,t=.03):
    box(x0,x1,y0,y1,-.05,-.012,m,0)
    for a,b in((x0,x0+.085),(x1-.085,x1)):box(a,b,y0,y1,-.03,t*.5,m)
    for a,b in rails:box(x0+.083,x1-.083,a,b,-.03,t*.5,m)
    for (_,a),(b,_) in zip(rails,rails[1:]):box(x0+.115,x1-.115,a+.03,b-.03,-.03,.006,m,.014)
leaf(2,2.55,0,2.2,((0,.22),(.84,.98),(1.5,1.6),(2.08,2.2)),'door');box(2.47,2.52,.95,1.16,0,.022,'iron',.004)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.027,location=(2.495,1.08,.035));bpy.context.object.data.materials.append(M['iron'])
def louvre(x0,broken):
    x1,y0,y1=x0+.5,.7,2.2
    for a,b in((x0,x0+.055),(x1-.055,x1)):box(a,b,y0,y1,-.03,.016,'shut',.005)
    for a,b in((y0,y0+.09),(1.42,1.49),(y1-.08,y1)):box(x0+.053,x1-.053,a,b,-.03,.016,'shut',.005)
    y=y0+.105
    while y<y1-.09:
        if not 1.395<y<1.505 and not(broken and R.random()<(.55 if y<1.42 else .14)):box(x0+.05,x1-.05,y-.022,y+.022,-.008,0,'shut',.002,rx=-.62,rz=R.uniform(-.05,.05) if broken and R.random()<.3 else 0)
        y+=.034
    for y in(y0+.25,y1-.25):box(x0-.002,x0+.16,y-.014,y+.014,.016,.022,'iron',.002)
louvre(2.6,False);louvre(3.15,True)
box(3.68,3.97,.7,2.2,-.05,.0,'wood',.01)
# the panel under a shop window, and a carved frieze beside it
leaf(2.6,3.3,0,.68,((0,.10),(.58,.68)),'door')
box(3.33,4,0,.68,-.05,0,'stone',0)
for i in range(4):box(3.345+i*.165,3.345+i*.165+.105,.30,.52,-.02,.05,'stone',.02)
for a,b,t in((.02,.10,.03),(.12,.20,.05),(.56,.66,.06)):box(3.33,4,a,b,-.02,t,'stone',.02)
for (x,y),s,b,f,h,w in zip(((0,3.6),(2,3.6),(0,3.2),(2,3.2)),('BOULANGERIE','CAFÉ DU PORT','HÔTEL DE LA PLAGE','ÉPICERIE'),('red','navy','cream','navy'),('gold','cream','navy','gold'),(.20,.21,.165,.22),(1.,1.,.94,1.1)):
    box(x,x+2,y,y+.4,-.05,-.008,b,0)
    for q in((x,x+2,y,y+.035),(x,x+2,y+.365,y+.4),(x,x+.035,y,y+.4),(x+1.965,x+2,y,y+.4)):box(*q,-.03,.012,b,.008)
    text(s,x+1,y+.2,h,f,wide=w)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=4;o=bpy.data.objects.new('c',cam);o.location=(2,2,3);C.objects.link(o);S.camera=o
w=bpy.data.worlds.new('w');S.world=w;w.light_settings.distance=.12;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
S.render.image_settings.file_format='OPEN_EXR_MULTILAYER' if 0 else 'OPEN_EXR'
# 5.x keeps the passes in the compositor: write each to a file of its own
t=bpy.data.node_groups.new('out','CompositorNodeTree');S.compositing_node_group=t;rl=t.nodes.new('CompositorNodeRLayers');fo=t.nodes.new('CompositorNodeOutputFile');fo.directory=OUT;fo.file_name='trim_';fo.format.media_type='MULTI_LAYER_IMAGE';fo.format.file_format='OPEN_EXR_MULTILAYER'
for k in('alb','rough','Normal','Ambient Occlusion'):
    s=rl.outputs[k];fo.file_output_items.new('RGBA' if k!='Normal' else 'VECTOR',k.replace(' ','')) if k!='rough' else fo.file_output_items.new('FLOAT',k);t.links.new(s,fo.inputs[len(fo.file_output_items)-1])
S.render.filepath=OUT+'/beauty';bpy.ops.render.render(write_still=True);print(os.listdir(OUT))
