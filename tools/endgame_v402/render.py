A=dict(a.split('=',1) for a in sys.argv if '=' in a)
cd=bpy.data.cameras.new('cam');co=bpy.data.objects.new('cam',cd);COL.objects.link(co);S.camera=co;cd.clip_end=2000
def setcam(c):
    M,t,f=CAM[c];co.matrix_world=Matrix.Translation(t)@Matrix((M[0],-M[1],-M[2])).transposed().to_4x4();cd.type='PERSP';cd.sensor_width=36;cd.lens=f/1344*36
def eye(p,q,lens=20):
    d=(Vector(q)-Vector(p));co.matrix_world=Matrix.Translation(p)@d.to_track_quat('-Z','Y').to_matrix().to_4x4();cd.type='PERSP';cd.sensor_width=36;cd.lens=lens
W_=bpy.data.worlds.new('w');S.world=W_;W_.use_nodes=True;wt=W_.node_tree;bg=wt.nodes['Background']
if CLAY:bg.inputs[0].default_value=(.75,.82,1,1);bg.inputs[1].default_value=.7
else:
    e=wt.nodes.new('ShaderNodeTexEnvironment');e.image=img('sky.hdr');hh=wt.nodes.new('ShaderNodeHueSaturation');hh.inputs['Saturation'].default_value=.45;wt.links.new(e.outputs[0],hh.inputs['Color']);wt.links.new(hh.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=float(A.get('sky',1.25))
az=math.radians(float(A.get('az',24)));el=math.radians(float(A.get('el',33)))
d=Vector((-math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),-math.sin(el)));l=bpy.data.lights.new('sun','SUN');l.energy=float(A.get('sun',9));l.angle=math.radians(.7);l.color=(1,.77,.54);lo=bpy.data.objects.new('sun',l);lo.rotation_euler=d.to_track_quat('-Z','Y').to_euler();COL.objects.link(lo)
R_=S.render;R_.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=int(A.get('spp',48));S.cycles.use_adaptive_sampling=True;S.cycles.adaptive_threshold=.03;S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.cycles.transparent_max_bounces=24;S.cycles.diffuse_bounces=3
R_.resolution_x=int(A.get('w',1344));R_.resolution_y=int(A.get('h',756));S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Base Contrast';S.view_settings.exposure=float(A.get('ev',0));R_.use_persistent_data=True;R_.threads_mode='FIXED';R_.threads=4
S.view_layers[0].use_pass_z=True
if CLAY:
    m=bpy.data.materials.new('clay');S.view_layers[0].material_override=m
VIEWS=json.load(open('views.json')) if os.path.exists('views.json') else {}
if 'save' in A:bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A['save']))
for v in A.get('v','1').split(','):
    if v in('1','3'):setcam(int(v))
    elif v=='top':
        co.matrix_world=Matrix.Translation((10.5,26.5,90));cd.type='ORTHO';cd.ortho_scale=float(A.get('os',64))
    else:q=VIEWS[v];eye(q[0],q[1],q[2])
    R_.image_settings.file_format='PNG';R_.filepath=os.path.abspath(f"out/{A.get('tag','t')}_{v}.png");bpy.ops.render.render(write_still=True);print('done',v,flush=True)
