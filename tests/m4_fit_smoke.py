from pathlib import Path
import json, struct
import trimesh, numpy as np

root=Path(__file__).resolve().parent.parent
js=(root/'src/aegis-1.4.5.js').read_text()
html=(root/'index.html').read_text()

# Read embedded catalog JSON without evaluating the game runtime.
i=js.find('catalog={')
assert i>=0
start=i+len('catalog='); depth=0; in_string=False; escape=False
for k in range(start,len(js)):
    ch=js[k]
    if in_string:
        if escape: escape=False
        elif ch=='\\\\': escape=True
        elif ch=='"': in_string=False
    else:
        if ch=='"': in_string=True
        elif ch=='{': depth+=1
        elif ch=='}':
            depth-=1
            if depth==0:
                catalog=json.loads(js[start:k+1]); break

w=next(x for x in catalog['WEAPONS'] if x['id']=='m4_test')
assert w['file']=='m416.glb'
assert w['name']=='M416 Carbine · TEST'
fit=catalog['WEAPON_GLB_FIT']['m4_test']
assert fit['scale']==1.28 and fit['pos']==[-0.012,0.018,0]
s=catalog['WEAPON_SOCKETS']['m4_test']
assert abs(s['muzzle'][2]-(-.615))<1e-6
assert abs(s['optic'][1]-.038)<1e-6
assert abs(s['under'][1]-(-.022))<1e-6
assert abs(s['mag'][1]-(-.086))<1e-6
assert abs(s['mag'][2]-(-.164))<1e-6
assert abs(s['grip'][2]-(-.02))<1e-6

# The normalized M416 bounds match the calibrated rig, with muzzle toward -Z.
glb=root/'assets/models/weapons/m416.glb'
assert (root/'assets/models/weapons/m4_test.glb').exists()
scene=trimesh.load(glb,force='scene',process=False)
assert np.allclose(scene.bounds[0],[-.029,-.172,-.620],atol=.002)
assert np.allclose(scene.bounds[1],[.029,.064,.300],atol=.002)

# The imported default magazine is a separate semantic mesh at the magazine well.
T,geom_name=scene.graph.get('M416 Default Magazine Root')
mag=scene.geometry[geom_name]
b=mag.bounds
corners=np.array([[x,y,z,1] for x in [b[0,0],b[1,0]] for y in [b[0,1],b[1,1]] for z in [b[0,2],b[1,2]]])
pts=(T@corners.T).T[:,:3]
center=(pts.min(0)+pts.max(0))/2
assert abs(center[1]-s['mag'][1])<.004 and abs(center[2]-s['mag'][2])<.004

# The two grip meshes are semantic so Rear Grip finishes can target the actual grip.
assert 'M416 Pistol Grip Frame' in scene.geometry
assert 'M416 Pistol Grip Texture' in scene.geometry
assert 'M416 DEFAULT MAGAZINE' in js
assert 'pistol grip' in js.lower()

# Weapon + attachments share the same fit root in gameplay and lobby.
assert "fitRoot.parent=viewRig" in js
assert "fitRoot.parent=holder" in js
assert "buildWeaponVisuals(B,scene,fitRoot" in js
assert "fitPoint=p=>p?.map((v,i)=>v*fitScale+fitPos[i])" in js
assert 'src/aegis-1.4.5.js?v=145' in html
assert 'src/aegis-1.4.3.js' not in html
print('PASS M416 model bounds, scale, muzzle/optic/underbarrel/magazine/grip sockets, semantic mesh names, and shared attachment transform')
