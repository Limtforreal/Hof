# python textures.py <folder with <key>_Diffuse|nor_gl|arm|Displacement.jpg from polyhaven.com, 2K, CC0> <folder of build.py's map.json and touch.json>
# The surfaces of the B-Day map into assets/textures/bday: 512 px for phones, 2K (1K for the small stuff) for strong computers; and the ground's own light and dirt.
import numpy as np,sys,os,json
from PIL import Image
from scipy import ndimage as nd
W,M=sys.argv[1:3];D=os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/bday/';os.makedirs(D+'2k',exist_ok=True)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055);im=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
# key: colour kept (0 grey .. 1 as scanned), gain, tint, how rough at least, big size
S=dict(plaster=(.72,1.05,(1,.98,.95),.0,2048),brick=(.72,.82,(1,.95,.92),.0,2048),stone=(.55,1.0,(.98,.99,1.04),.0,2048),conc=(.5,.92,(1,1,1.02),.0,2048),cobble=(.5,.62,(.96,.98,1.04),-.22,2048),mud=(.8,1.35,(1,.97,.94),-.12,2048),sand=(.85,1.35,(1,.96,.90),-.08,2048),
 debris=(.6,1.0,(1,.97,.93),0,1024),tiles=(.7,.75,(1,.95,.92),0,1024),steel=(.18,1.5,(1,.94,.90),.05,1024),planks=(.55,.9,(1,.97,.95),0,1024),beam=(.6,.9,(1,.97,.94),0,1024),cloth=(.6,1.25,(1,.98,.92),0,1024))
def rd(k,p,s,mode='RGB'):return Image.open(f'{W}/{k}_{p}.jpg').convert(mode).resize((s,s),Image.LANCZOS)
for k,(sat,gain,tint,rough,big) in S.items():
    for s in(512,big):
        a=lin(np.asarray(rd(k,'Diffuse',s))/255.);g=a@np.array([.2126,.7152,.0722]);a=(g[...,None]+(a-g[...,None])*sat)*gain*np.array(tint);c=im(srgb(a));o=np.asarray(rd(k,'arm',s)).astype(float)/255;o[...,1]=np.clip(o[...,1]+rough,.12,1);orm=im(o);nor=rd(k,'nor_gl',s)
        if s==512:c.save(D+k+'_512.jpg',quality=84);orm.save(D+k+'_orm_512.jpg',quality=76);nor.save(D+k+'_n_512.jpg',quality=84)
        else:c.save(D+f'2k/{k}.webp',quality=80);orm.save(D+f'2k/{k}_orm.webp',quality=62);nor.putalpha(rd(k,'Displacement',s,'L'));nor.save(D+f'2k/{k}_n.webp',quality=78,alpha_quality=60,exact=True)
    print(k,im(srgb(a)).resize((1,1),Image.BOX).getpixel((0,0)))
# --- the ground map: craters, ruts, soot, dust round the rubble and wet sand, over the whole 76 x 64 m, as a share of the tiled picture ---
H,Wd=1280,1520;ys=np.linspace(-32,32,H);xs=np.linspace(-38,38,Wd);X,Y=np.meshgrid(xs,ys);r=np.random.default_rng(3);px=Wd/76
def noise(f,k):q=np.random.default_rng(k).random((int(64*f)+3,int(76*f)+3));return nd.map_coordinates(q,[(Y+32)*f+1,(X+38)*f+1],order=3,mode='nearest')
f=noise(.12,1)*.5+noise(.35,2)*.3+noise(1.1,3)*.2;m=np.ones((H,Wd,3))*(.74+.52*(f-.5))[...,None];h=(noise(.5,4)-.5)*.10+(noise(2,5)-.5)*.045+(noise(6,6)-.5)*.02
damp=np.clip((noise(.09,7)-.52)*5,0,1)*np.clip((noise(.6,8)-.3)*3,0,1);m*=(1-.38*damp)[...,None]*np.array([1,1,1.01])
for c,w in((-20.,.0),(0,0),(20,0)): # wheel ruts down the three lanes
    q=c+.9*np.sin(X*.11+c);k=(abs(X)>4.4)&(X>-25)&(X<36);lane=np.exp(-((Y-q)/2.6)**2);m*=(1+.10*lane*k)[...,None]
    for o in(-.85,.85):
        t=np.exp(-((Y-q-o-(noise(.3,int(20+c))-.5)*.5)/.16)**2)*np.clip((noise(.4,int(41+o*2))-.25)*3,0,1)*k*np.where(X>22,1.6,1);h-=.05*t;m*=(1-.22*t)[...,None]
wet=np.clip((-31.2-X+(noise(.35,9)-.5)*2.2)/2.4,0,1);m*=(1-.42*wet)[...,None];h*=1-.8*wet # the sand the waves reach
for a,b in((-34.2,.55),(-33.1,.3)):l=np.exp(-((X-a-(noise(.22,int(-a*10))-.5)*1.4)/.10)**2)*np.clip((noise(.8,int(-a*7))-.35)*3,0,1);m+=(l*b)[...,None]*np.array([.55,.57,.6])
for x in(-25.1,22.4):m*=(1-.35*np.exp(-((X-x)/.5)**2))[...,None]
for x in(-4.3,4.3):m*=(1-.30*np.exp(-((X-x)/.35)**2))[...,None]
for t in json.load(open(M+'/touch.json')):
    k,x,z,s=t;d=np.hypot(X-x,Y-z)/s*(1+.35*(f-.5));w=np.clip(1-d,0,1)
    if k=='dust':m*=(1+.34*(w**.8)[...,None]*np.array([1.05,.98,.9]))
    else:m*=(1-.72*w**1.2)[...,None]
J=json.load(open(M+'/map.json'))
for d in J['decals']:
    if d[0]!='crater':continue
    _,x,_,zz,w,*_=d;R=w*.5;t=np.arctan2(Y-zz,X-x);u=np.hypot(X-x,Y-zz)/R*(1+.05*np.sin(t*2+x)+.04*np.sin(t*5+zz)+.03*np.sin(t*13));h+=.30*np.exp(-((u-.95)/.22)**2)-.55*np.clip(1-(u/.8)**2,0,1);m*=(1-.55*np.exp(-(u/.75)**2)*(1+.12*np.sin(t*9+3*np.sin(t*4))))[...,None];m*=(1+.14*np.exp(-((u-1)/.2)**2))[...,None]
occ=np.zeros((H,Wd)) # contact shade beside everything solid that stands on the ground
for x,z,w,d,hh,k,y in J['objects']:
    if y<.05 and hh>.5:occ[max(0,int((z-d/2+32)*H/64)):int((z+d/2+32)*H/64)+1,max(0,int((x-w/2+38)*px)):int((x+w/2+38)*px)+1]=1
m*=(1-.55*np.clip(nd.gaussian_filter(occ,px*.35),0,1)-.18*np.clip(nd.gaussian_filter(occ,px*1.1),0,1))[...,None]
gy,gx=np.gradient(h,64/H,76/Wd);sun=np.array([.30,.62,-.72]);sun/=np.linalg.norm(sun);nz=1/np.sqrt(gx**2+gy**2+1);m*=(.35+.65*np.clip((-gx*sun[0]+sun[1]-gy*sun[2])*nz/sun[1],0,1.9))[...,None]
top=np.percentile(m,99.5);print('ground scale',top,'mean',m.mean((0,1)));im(srgb(np.clip(m/top,0,1))[::-1]).save(D+'ground_map.webp',quality=82)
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
    tt=np.arctan2(yy-y,xx-x);d=np.hypot(xx-x,yy-y)/rr*(1+.07*np.sin(tt*3+i)+.05*np.sin(tt*7+2*i)+.05*np.sin(tt*13+i));chip=np.clip((2.1-d)*2,0,1);hole=np.clip((.95-d)*3,0,1);col=(np.array([.080,.066,.053])*(1.0-.35*(yy-y<0)[...,None])*(1-hole[...,None])+.03*hole[...,None]);w=np.maximum(chip*.9,hole);g=(w>A)[...,None];Cc=np.where(g,col,Cc);A=np.maximum(A,w)
sheet[S:,S:,:3]=Cc;sheet[S:,S:,3]=A
Image.fromarray((np.clip(np.dstack([srgb(sheet[...,:3]),sheet[...,3]]),0,1)*255).astype(np.uint8)).save(D+'scars.webp',quality=82,alpha_quality=85,exact=True)
