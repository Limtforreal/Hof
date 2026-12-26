# python textures.py <work dir> <map.bin> <ground.npy> <map.json> : the surfaces of the map, coloured as in the scene, into assets/textures/endgame402
import numpy as np,sys,os,json,struct,math
from PIL import Image
W,BIN,EXR,MAP=sys.argv[1:5];D=os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/endgame402/';os.makedirs(D+'2k',exist_ok=True)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
im=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
b=open(BIN,'rb').read();n=struct.unpack('<I',b[:4])[0];C={g['m']:g['c'] for g in json.loads(b[4:4+n])['groups'] if 'c' in g}
SRC=dict(conc='plaster_grey_04',wall='concrete_layers_02',block='concrete_block_wall',floor='concrete_floor_worn_001',planks='wooden_planks',beam='brown_planks_05',ground='dry_ground_rocks')
GTINT=np.array([1.15,1.24,1.18]);C['ground']=GTINT
def rd(k,p,s,mode='RGB'):return Image.open(f'{W}/tex/{SRC[k]}_{p}.jpg').convert(mode).resize((s,s),Image.LANCZOS)
for k in SRC:
    for s in(512,2048):
        c=im(srgb(lin(np.asarray(rd(k,'Diffuse',s))/255.)*np.array(C[k])));orm=rd(k,'arm',s);nor=rd(k,'nor_gl',s)
        if s==512:c.save(D+k+'_512.jpg',quality=86);orm.save(D+k+'_orm_512.jpg',quality=80);nor.save(D+k+'_n_512.jpg',quality=88)
        else:
            c.save(D+f'2k/{k}_2048.webp',quality=84);orm.save(D+f'2k/{k}_orm_2048.webp',quality=70);h=rd(k,'Displacement',s,'L');nor.putalpha(h.resize((s,s)));nor.save(D+f'2k/{k}_n_2048.webp',quality=82,alpha_quality=70,exact=True)
# --- the ground's own colours, ruts and scars, relative to the tiled texture ---
a=np.load(EXR)
from scipy import ndimage as nd
a=nd.gaussian_filter(a.astype(np.float32),(2.2,2.2,0));H,Wd=a.shape[:2]
a=a[:,::-1];base=lin(np.asarray(rd('ground','Diffuse',256))/255.).mean((0,1))*GTINT;m=a/base
z=np.load(W+'/mask.npz');ys=np.linspace(24.8-32,24.8+32,H);xs=np.linspace(9.2+38,9.2-38,Wd);X,Y=np.meshgrid(xs,ys);q=z['rut'];N=q.shape[0];rut=nd.map_coordinates(q.astype(np.float32),[(Y+55)/160*N,(X+70)/160*N],order=1)
r=np.random.default_rng(3);noise=sum(nd.zoom(r.random((int(64*f)+2,int(76*f)+2)),(H/(int(64*f)+2),Wd/(int(76*f)+2)),order=3)[:H,:Wd]*w for f,w in((.5,.05),(2,.02),(6,.008)))
h=-.13*rut+noise;M=json.load(open(MAP));px=Wd/76
for d in M['decals']:
    if d[0]!='crater':continue
    _,x,_,zz,w,*_=d;cx,cy=(x+38)*px,(zz+32)*px;R=w*.5*px;yy,xx=np.mgrid[max(0,int(cy-R*1.6)):min(H,int(cy+R*1.6)),max(0,int(cx-R*1.6)):min(Wd,int(cx+R*1.6))];t=np.arctan2(yy-cy,xx-cx);u=np.hypot(xx-cx,yy-cy)/R*(1+.05*np.sin(t*2+x)+.03*np.sin(t*5+zz)+.02*np.sin(t*13));s=(slice(yy.min(),yy.max()+1),slice(xx.min(),xx.max()+1))
    h[s]+=.30*np.exp(-((u-.95)/.22)**2)-.55*np.clip(1-(u/.8)**2,0,1);m[s]*=(1-.62*np.exp(-(u/.75)**2)*(1+.12*np.sin(t*9+3*np.sin(t*4))))[...,None];m[s]*=(1+.12*np.exp(-((u-1)/.2)**2))[...,None]
gy,gx=np.gradient(h,64/H,76/Wd);sun=np.array([-.341,.545,.766]);nz=1/np.sqrt(gx**2+gy**2+1);sh=np.clip((-gx*sun[0]+sun[1]-gy*sun[2])*nz/sun[1],0,1.9);m*=(.35+.65*sh)[...,None]
top=np.percentile(m,99.3);print('ground scale',top,'mean',m.mean((0,1)));m=np.clip(m/top,0,1);json.dump(float(top),open(os.path.dirname(MAP)+'/gscale.json','w'))
im(srgb(m)[::-1]).resize((1536,1292),Image.LANCZOS).save(D+'ground_map.webp',quality=84)
# --- scars: scorch, crater rim, soot, bullet holes on one sheet ---
S=512;yy,xx=np.mgrid[0:S,0:S]/(S-1.)*2-1;t=np.arctan2(yy,xx);u=np.hypot(xx,yy);sheet=np.zeros((S*2,S*2,4))
fb=lambda s,k:sum(nd.zoom(np.random.default_rng(k+i).random((int(s*2**i)+1,)*2),S/(int(s*2**i)+1),order=3)[:S,:S]*.5**i for i in range(4))/1.875
ray=nd.map_coordinates(fb(10,5),[abs(t)/np.pi*(S-2),(u*60)%S],order=1);f=fb(5,1)
sc=np.clip(1.25-u*1.35+(ray-.5)*.9+(f-.5)*.7,0,1)*np.clip((1-u)*4,0,1);sheet[:S,:S,:3]=np.array([.035,.03,.027])+.05*f[...,None];sheet[:S,:S,3]=sc**1.3*.93
rim=np.exp(-((u-.62+.03*np.sin(t*2+1)+.02*np.sin(t*5)+(f-.5)*.2)/.13)**2);cr=np.clip(1.1-u*1.6+(ray-.5)*.8,0,1);al=np.clip(cr*.95+rim*.42,0,1)*np.clip((1-u)*4,0,1);k=np.clip(rim*(1-cr*.7),0,1)[...,None];sheet[:S,S:,:3]=np.array([.04,.034,.03])*(1-k)+np.array([.20,.135,.08])*k*(.7+.6*f[...,None]);sheet[:S,S:,3]=al
v=(yy+1)/2 # row 0 = top of the picture
soot=np.clip(1.15-np.hypot(xx*1.05,np.where(yy>.25,(yy-.25)*1.7,(yy-.25)*.8))*1.25+(fb(6,31)-.5)*1.0,0,1)*np.clip((1-abs(xx))*4,0,1)*np.clip((1-abs(yy))*4,0,1);sheet[S:,:S,:3]=np.array([.05,.043,.038]);sheet[S:,:S,3]=soot**1.2*.9
q=np.random.default_rng(8);A=np.zeros((S,S));Cc=np.zeros((S,S,3))
for i in range(46):
    x,y=q.normal(0,.36,2);rr=q.uniform(.018,.05)*(2 if i%9==0 else 1)
    if max(abs(x),abs(y))>.86:continue
    tt=np.arctan2(yy-y,xx-x);d=np.hypot(xx-x,yy-y)/rr*(1+.07*np.sin(tt*3+i)+.05*np.sin(tt*7+2*i)+.05*np.sin(tt*13+i));chip=np.clip((2.1-d)*2,0,1);hole=np.clip((.95-d)*3,0,1);col=(np.array([.60,.56,.50])*(1.0-.35*(yy-y<0)[...,None])*(1-hole[...,None])+.03*hole[...,None]);w=np.maximum(chip*.9,hole);g=(w>A)[...,None];Cc=np.where(g,col,Cc);A=np.maximum(A,w)
sheet[S:,S:,:3]=Cc;sheet[S:,S:,3]=A
Image.fromarray((np.clip(np.dstack([srgb(sheet[...,:3]),sheet[...,3]]),0,1)*255).astype(np.uint8)).save(D+'scars.webp',quality=82,alpha_quality=85,exact=True)
