# npz light groups -> assets/gi/<map>_{vol,ground,groundlow}.webp ; stored value = sqrt(E/R)
import numpy as np,sys,json,os
from PIL import Image
n=sys.argv[1];z=np.load(n+'.npz');H=os.path.dirname(os.path.abspath(__file__))+'/';W=json.load(open(H+n+'.weights.json'));R=4.;NX,NZ,NY=152,128,15;out=H+'../../assets/gi/';os.makedirs(out,exist_ok=True)
ins=np.load(n+'.inside.npy').reshape(NY,NZ,NX);G=[g for g in ('sky','sun','lamp','glow') if f'v_{g}_0' in z.files]
def vol(a):return a.astype(np.float32).reshape(NZ,NY,NX,3).transpose(1,0,2,3) # y,z,x
AX=[(0,0,1),(0,0,-1),(1,0,0),(-1,0,0),(0,1,0),(0,-1,0)] # +x -x +y -y +z -z as (y,z,x) offsets
def shift(a,o):
    for k in range(3):
        if o[k]:
            a=np.roll(a,o[k],k);s=[slice(None)]*a.ndim;s[k]=slice(0,1) if o[k]>0 else slice(-1,None);t=list(s);t[k]=slice(1,2) if o[k]>0 else slice(-2,-1);a[tuple(s)]=a[tuple(t)]
    return a
OFF=[(a,b,c) for a in(-1,0,1) for b in(-1,0,1) for c in(-1,0,1) if (a,b,c)!=(0,0,0)]
def fix(E,d,bad):
    E=E.copy();v=~bad
    for it in range(4):
        num=np.zeros_like(E);den=np.zeros(v.shape,np.float32)
        for o in OFF:
            # neighbour at p+o; prefer those on the side the surface faces
            w=1/np.linalg.norm(o)*(1. if np.dot(o,AX[d])>0 else .02);s=tuple(-x for x in o);m=shift(v.astype(np.float32),s)*w;num+=shift(E,s)*m[...,None];den+=m
        f=(~v)&(den>0);E[f]=num[f]/den[f][:,None];v=v|f
        if v.all():break
    return E
def smooth(E,k=2):
    for _ in range(k):
        L=np.log(E.mean(-1)+.01);num=E*2;den=np.full(L.shape,2.,np.float32)
        for o in OFF:
            s=tuple(-x for x in o);w=(1/np.dot(o,o))*np.exp(-((shift(L,s)-L)/.45)**2);num+=shift(E,s)*w[...,None];den+=w
        E=num/den[...,None]
    return E
# 'cap' (optional): lamp light on white ground is rolled off softly near this irradiance instead of burning out
def cap(E):
    c=W.get('cap');return E/np.sqrt(1+(E.mean(-1,keepdims=True)/c)**2) if c else E
V=[]
for d in range(6):
    E=sum(vol(z[f'v_{g}_{d}'])*np.array(W[g],np.float32) for g in G)+np.array(W.get('floor',[0,0,0]),np.float32);V.append(cap(smooth(fix(E,d,ins))))
vis=vol(z['v_vis']).max(-1)/max(json.load(open(H+n+'.lights.json'))['sunColor']);vis=smooth(fix(np.repeat(vis[...,None],3,-1),2,ins),1)[...,0]
print(n,'vol mean',np.mean(V),'p99.5',np.percentile(V,99.5),'open up',np.percentile(V[2][2].mean(-1),50))
enc=lambda E:(np.sqrt(np.clip(E/R,0,1))*255+.5).astype(np.uint8)
rows=[enc(E).transpose(1,0,2,3).reshape(NZ,NY*NX,3) for E in V];rows.append(np.repeat((np.clip(vis,0,1)*255+.5).astype(np.uint8).transpose(1,0,2).reshape(NZ,NY*NX,1),3,-1))
Image.fromarray(np.vstack(rows)).save(out+n+'_vol.webp',quality=90,method=6)
g=sum(z[f'g_{k}'].astype(np.float32)*np.array(W[k],np.float32) for k in G)+np.array(W.get('floor',[0,0,0]),np.float32)
def bil(E,k=1):
    for _ in range(k):
        L=np.log(E.mean(-1)+.01);num=E*2;den=np.full(L.shape,2.,np.float32)
        for a in(-2,-1,0,1,2):
            for b in(-2,-1,0,1,2):
                if a or b:
                    r=np.roll(E,(a,b),(0,1));l=np.roll(L,(a,b),(0,1));w=np.exp(-(a*a+b*b)/3-((l-L)/.5)**2);num+=r*w[...,None];den+=w
        E=num/den[...,None]
    return E
g=cap(bil(g,3))
print('ground mean',g.mean((0,1)),'p99',np.percentile(g,99))
Image.fromarray(enc(g)).save(out+n+'_ground.webp',quality=86,method=6) # row 0 = z -32
gv=z['g_vis'].astype(np.float32).max(-1)/max(json.load(open(H+n+'.lights.json'))['sunColor'])
low=np.dstack([enc(g),(np.clip(gv,0,1)*191+64).astype(np.uint8)]);Image.merge('RGBA',[Image.fromarray(low[...,k]).resize((1024,862),Image.BOX) for k in range(4)]).save(out+n+'_groundlow.webp',quality=84,method=6,exact=True) # low tier: sun visibility in alpha
os.system(f'ls -la {out}')
