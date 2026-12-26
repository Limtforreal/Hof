# endgame cube faces -> linear equirect with the sun disc clipped (the sun is its own light)
import numpy as np,sys,os
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/assets/textures/endgame/sky1024_';F={k:np.asarray(Image.open(R+k+'.jpg').convert('RGB').resize((256,256),Image.BOX))/255. for k in ('px','nx','py','ny','pz','nz')}
H,W=128,256;v,u=np.meshgrid((np.arange(H)+.5)/H,(np.arange(W)+.5)/W,indexing='ij');lat=(v-.5)*np.pi;lon=(u-.5)*2*np.pi
# blender equirect: u=.5 is -Y?  direction = (sin lon.., ) handled below: u=(atan2(d.y,-d.x))/(2pi)+.5
dx=-np.cos(lat)*np.cos(lon);dy=np.cos(lat)*np.sin(lon);dz=np.sin(lat);X,Y,Z=dx,dz,dy # game axes
t=-.42;X,Z=X*np.cos(t)-Z*np.sin(t),X*np.sin(t)+Z*np.cos(t) # the box is turned by the game (sky.rotation.y)
o=np.zeros((H,W,3));ax,ay,az=abs(X),abs(Y),abs(Z)
def put(m,f,s,t,d):
    i=np.clip(((s/d+1)/2*255).astype(int),0,255);j=np.clip(((t/d+1)/2*255).astype(int),0,255);o[m]=F[f][j[m],i[m]]
m=(ax>=ay)&(ax>=az);put(m&(X>0),'px',-Z,-Y,ax);put(m&(X<=0),'nx',Z,-Y,ax);m=(ay>ax)&(ay>=az);put(m&(Y>0),'py',X,Z,ay);put(m&(Y<=0),'ny',X,-Z,ay);m=(az>ax)&(az>ay);put(m&(Z>0),'pz',X,-Y,az);put(m&(Z<=0),'nz',-X,-Y,az)
o=o**2.2;import bpy
im=bpy.data.images.new('s',W,H,float_buffer=True);im.colorspace_settings.name='Non-Color';a=np.ones((H,W,4),np.float32);a[...,:3]=o;im.pixels.foreach_set(a.ravel());im.filepath_raw=os.path.abspath('endgame_sky.exr');im.file_format='OPEN_EXR';im.save();print(o.mean((0,1)),o[H//2:].mean((0,1)))
