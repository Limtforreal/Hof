# python light.py : lighter copies of the two props the map repeats most (15 crates, 16 barriers)
import bpy,os
R=os.path.dirname(os.path.abspath(__file__))+'/../../assets/models/'
for src,out,tris in(('endgame/old_military_crate','crate_v402',700),('harbor3/jersey_barrier','barrier_v402',300)):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=R+src+'.glb')
    for o in [o for o in bpy.data.objects if o.type=='MESH']:
        bpy.context.view_layer.objects.active=o;o.data.calc_loop_triangles();n=sum(len(x.data.loop_triangles) for x in bpy.data.objects if x.type=='MESH')
        d=o.modifiers.new('d','DECIMATE');d.ratio=tris/n;bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.export_scene.gltf(filepath=R+'endgame/'+out+'.glb',export_format='GLB',export_image_format='WEBP',export_image_quality=85,export_yup=True)
