# python ground.py <work dir> <out.npy> : the colour of the ground alone, from straight above, over the 76 x 64 m the game lights.
import bpy,sys,os
from mathutils import Matrix
W,O=sys.argv[1:3];bpy.ops.wm.open_mainfile(filepath=W+'/f.blend');S=bpy.context.scene;ob=bpy.data.objects
N=bpy.data.scenes.new('top')
for n in('ground','ground far'):N.collection.objects.link(ob[n])
c=bpy.data.objects.new('c',bpy.data.cameras.new('c'));N.collection.objects.link(c);N.camera=c;c.matrix_world=Matrix.Translation((9.2,24.8,60));c.data.type='ORTHO';c.data.ortho_scale=76
for n in('ground','ffloor'):
    t=bpy.data.materials[n].node_tree;b=t.nodes['Principled BSDF'];e=t.nodes.new('ShaderNodeEmission');t.links.new(b.inputs['Base Color'].links[0].from_socket,e.inputs[0]);t.links.new(e.outputs[0],t.nodes['Material Output'].inputs[0])
R=N.render;R.resolution_x=2048;R.resolution_y=1724;R.engine='CYCLES';N.cycles.samples=6;N.cycles.use_denoising=False;N.cycles.max_bounces=0
R.image_settings.file_format='OPEN_EXR';R.image_settings.color_depth='16';R.filepath=os.path.abspath(O)+'.exr';bpy.ops.render.render(write_still=True,scene='top')
import numpy as np;I=bpy.data.images.load(R.filepath);w,h=I.size;a=np.empty(w*h*4,np.float32);I.pixels.foreach_get(a);np.save(O,a.reshape(h,w,4)[...,:3].astype(np.float16)) # row 0 = south, column 0 = west
