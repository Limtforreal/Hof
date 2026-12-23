"""Offline ground lighting from actual map boxes and floodlight fixtures.
Area-light approximation: 5 emitter positions, ray/AABB visibility; distance AO.
No runtime raymarch. Output sRGB diffuse lightmap + linear AO texture.
"""
import json, subprocess
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
import re as _re
RUNTIME=_re.search(r'src="src/(aegis-\d+\.\d+\.\d+\.js)\?v=\d+"',(ROOT/'index.html').read_text()).group(1)
s=(ROOT/'src'/RUNTIME).read_text()
world=s[s.index("const half=[35.5,29.5]"):s.index("// Static collision broad phase")]
fixtures=s[s.index('const dockFixtures180='):s.index('const craneBeaconPositions180=')]
data=json.loads(subprocess.check_output(['node','-e','const modules={};'+world+fixtures+";console.log(JSON.stringify({objects:objects,fixtures:dockFixtures180}));"],text=True))
W,H=768,640
x,z=np.meshgrid((np.arange(W)+.5)/W*76-38,32-(np.arange(H)+.5)/H*64)
y=.025; ao=np.ones_like(x); lighting=np.zeros_like(x)
for o in data['objects']:
 if o['y']>.05:continue
 dx=np.maximum(np.abs(x-o['x'])-o['w']/2,0); dz=np.maximum(np.abs(z-o['z'])-o['d']/2,0)
 distance=np.hypot(dx,dz); ao=np.minimum(ao,1-.48*np.exp(-distance*distance/(.65+min(o['h'],4)*.20)**2))
for a in data['fixtures']:
 direction=np.array([a['tx']-a['x'],a['ty']-a['y'],a['tz']-a['z']]);direction/=np.linalg.norm(direction)
 vis=0
 for ox,oz in [(0,0),(-.85,0),(.85,0),(0,-.45),(0,.45)]:
  lx,ly,lz=a['x']+ox,a['y'],a['z']+oz; dx=lx-x; dy=ly-y; dz=lz-z
  visible=np.ones_like(x,dtype=bool)
  for o in data['objects']:
   lo=np.zeros_like(x)+.002; hi=np.ones_like(x)*.998
   for origin,delta,mn,mx in [(x,dx,o['x']-o['w']/2,o['x']+o['w']/2),(y,dy,o['y']+.02,o['y']+o['h']),(z,dz,o['z']-o['d']/2,o['z']+o['d']/2)]:
    delta=np.where(np.abs(delta)<1e-8,1e-8,delta); t1=(mn-origin)/delta;t2=(mx-origin)/delta;lo=np.maximum(lo,np.minimum(t1,t2));hi=np.minimum(hi,np.maximum(t1,t2))
   visible &= hi<lo
  vis=vis+visible.astype(float)/5
 dx=x-a['x'];dy=y-a['y'];dz=z-a['z'];dist=np.sqrt(dx*dx+dy*dy+dz*dz)
 dot=(dx*direction[0]+dy*direction[1]+dz*direction[2])/dist
 edge=np.clip((dot-np.cos(a['angle']/2))/(np.cos(a['angle']*.31)-np.cos(a['angle']/2)),0,1);edge=edge*edge*(3-2*edge)
 lighting+=vis*edge*(-dy/dist)*(.24*(24/dist)**2)
lighting=np.clip(lighting,0,.26)*ao
rgb=np.stack([lighting,lighting*.81,lighting*.58],axis=2)
srgb=np.where(rgb<=.0031308,12.92*rgb,1.055*np.power(rgb,1/2.4)-.055)
p=ROOT/'assets/textures/realism230';p.mkdir(exist_ok=True)
Image.fromarray(np.round(srgb*255).astype('uint8')).save(p/'dock-light.webp',quality=95,method=6)
Image.fromarray(np.repeat(np.round(ao*255).astype('uint8')[...,None],3,axis=2)).save(p/'dock-ao.webp',lossless=True,method=6)
print('Baked',len(data['objects']),'occluders',len(data['fixtures']),'area lights',W,H,'AO',ao.min(),ao.max(),'lighting',lighting.min(),lighting.max())
