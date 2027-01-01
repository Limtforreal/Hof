# python glass.py: the cathedral's stained glass, drawn here (our own design), lit from behind by the fires: three tall windows and two roses on one sheet
# -> assets/textures/bday423/glass_1024.webp (strong devices 2048 x 1024) and glass_512.webp. Alpha 0: panes the shells broke.
import numpy as np,os
from PIL import Image
from scipy import ndimage as nd
D=os.path.dirname(os.path.abspath(__file__))+'/../../assets/textures/bday423/';Z=2;R=np.random.default_rng(1944)
BLUE,SKY,RED,AMBER,GREEN,PEARL,WINE=[np.array(c,float) for c in((.02,.10,.72),(.05,.36,.86),(.80,.03,.03),(1.,.52,.06),(.03,.46,.16),(1.,.86,.58),(.42,.04,.36))]
def noise(h,w,s):return nd.zoom(R.random((h//s+3,w//s+3)),s,order=3)[:h,:w]
def finish(lab,pal,tone,lead,breaks,size):
    """every number in lab is one pane; pal: kind of pane -> its colours"""
    h,w=lab.shape;u,inv=np.unique(lab,return_inverse=True);inv=inv.reshape(h,w);col=np.zeros((len(u),3));cut=np.zeros(len(u),bool)
    cy=nd.mean(np.mgrid[:h,:w][0],inv,np.arange(len(u)))/h;cx=nd.mean(np.mgrid[:h,:w][1],inv,np.arange(len(u)))/w
    for i,k in enumerate(u):c=pal[int(k)//100000];col[i]=c[R.integers(len(c))]*R.uniform(.55,1.25)+R.uniform(0,.03,3);cut[i]=any(np.hypot(cx[i]-x,(cy[i]-y)*h/w)<r*R.uniform(.75,1.2) for x,y,r in breaks) or R.random()<.025
    a=col[inv];a*=(.72+.56*noise(h,w,24*Z//2))[...,None]*(.85+.3*noise(h,w,5*Z))[...,None] # hand-made glass: streaks and seeds
    e=(nd.maximum_filter(inv,3)!=nd.minimum_filter(inv,3));d=nd.distance_transform_edt(~e);L=np.clip((d-lead*Z)/(1.6*Z),0,1);halo=np.exp(-d/(10*Z))
    a=a*(1-.35*halo)[...,None]*tone[...,None];hole=cut[inv]&(d>lead*Z*1.1);a=a*L[...,None]+np.array([.018,.017,.018])*(1-L)[...,None]
    al=np.where(hole,0.,1.);k=Z;a=a.reshape(h//k,k,w//k,k,3).mean((1,3));al=al.reshape(h//k,k,w//k,k).mean((1,3));return np.dstack([np.clip(a,0,1.15)/1.15,al])
def lancet(scheme,breaks):
    w,h=512*Z,1024*Z;y,x=np.mgrid[:h,:w]/w;y=2-y;lab=np.zeros((h,w),int);X=np.abs(x-.5)
    # ground: a lattice of lozenges
    s=.115;p=np.floor((x+y*.62)/s);q=np.floor((x-y*.62)/s+40);lab=100000*(1+((p+q)%2==0))+(p*100+q).astype(int)
    b=X>.395;t=np.floor(y/.085);lab=np.where(b,300000+(t*2+(x>.5)).astype(int),lab);b=X>.462;t=np.floor(y/.16+.5);lab=np.where(b,400000+(t*2+(x>.5)).astype(int),lab)
    for i,cy in enumerate((.30,.92,1.50)): # medallions: a ring of beads, petals, a star in the middle
        r=np.hypot(x-.5,y-cy);a=(np.arctan2(y-cy,x-.5)/(2*np.pi))%1;k=i*1000
        lab=np.where(r<.335,500000+k+np.floor(a*20).astype(int),lab);lab=np.where(r<.285,600000+k+np.floor(a*8+.5).astype(int)%8,lab)
        pet=r<.265*np.abs(np.cos(4*np.pi*a))**.45;lab=np.where(pet,700000+k+np.floor(a*8+.5).astype(int)%8+100*(r>.17),lab);lab=np.where(r<.085,800000+k+np.floor(a*4).astype(int),lab);lab=np.where(r<.038,900000+k,lab)
    for cy in(.61,1.21): # between them: small quatrefoils
        for sx in(-1,1):r=np.hypot(X*1-.33,y-cy)*1.;m=(r<.075)&((x-.5)*sx>0);lab=np.where(m,900000+int(cy*100)*10+sx+2+np.where(r<.035,500,0),lab)
    tone=.70+.55*np.exp(-((x-.5)**2*3+(y-.55)**2*.9));return finish(lab,scheme,tone,2.0,breaks,None)
def rose(scheme,breaks):
    w=512*Z;y,x=np.mgrid[:w,:w]/w-.5;r=np.hypot(x,y)*2;a=(np.arctan2(y,x)/(2*np.pi))%1;f=lambda n,o=0:np.floor(a*n+o).astype(int)%n
    lab=100000+f(48)+100*(r>.93);lab=np.where(r<.86,200000+f(24)+100*(r>.74),lab)
    for n,rc,rr,k in((12,.70,.125,5),(12,.43,.105,7)):
        t=(f(n,.5)/n)*2*np.pi;q=np.hypot(x*2-rc*np.cos(t),y*2-rc*np.sin(t));lab=np.where(q<rr,k*100000+f(n,.5),lab);lab=np.where(q<rr*.62,(k+1)*100000+f(n,.5),lab);lab=np.where(q<rr*.28,900000+k*100+f(n,.5),lab)
    inn=(r<.30)&(r>=.10);lab=np.where(inn,300000+f(12)+100*(r>.2),lab);lab=np.where(r<.27*np.abs(np.cos(3*2*np.pi*a))**.5,400000+f(6,.5),lab);lab=np.where(r<.10,900000+f(4),lab)
    return finish(lab,scheme,.80+.45*np.exp(-r**2*1.6),1.7,breaks,None)
a_=dict(zip(range(1,10),([BLUE],[BLUE,BLUE*.6,SKY],[RED,PEARL],[BLUE,GREEN],[PEARL,AMBER],[BLUE,SKY],[RED,RED,AMBER],[AMBER],[PEARL])))
b_=dict(zip(range(1,10),([RED*.8],[BLUE,WINE],[PEARL,BLUE],[RED,GREEN],[AMBER,PEARL],[RED,WINE],[BLUE,SKY],[PEARL],[AMBER])))
c_=dict(zip(range(1,10),([GREEN,BLUE],[BLUE],[AMBER,RED],[RED],[PEARL],[GREEN,SKY],[AMBER,RED],[SKY],[PEARL])))
r_=dict(zip(range(1,10),([RED,BLUE,PEARL],[BLUE,BLUE,SKY],[BLUE,RED],[AMBER,PEARL],[RED,AMBER],[PEARL],[BLUE,SKY],[AMBER],[PEARL])))
s_=dict(zip(range(1,10),([BLUE,GREEN],[RED,RED,WINE],[BLUE],[PEARL,AMBER],[BLUE,SKY],[AMBER],[AMBER,RED],[PEARL],[AMBER])))
im=np.zeros((1024,2048,4))
im[:,:512]=lancet(a_,[(.85,.28,.28),(.2,.72,.16)]);im[:,512:1024]=lancet(b_,[(.2,.45,.30),(.7,.9,.22)]);im[:,1024:1536]=lancet(c_,[(.6,.14,.34),(.25,.62,.18)]);im[:512,1536:]=rose(r_,[(.80,.24,.13),(.30,.86,.09)]);im[512:,1536:]=rose(s_,[(.25,.3,.24),(.7,.75,.16)])
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
im[...,:3]=srgb(im[...,:3]);i=Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8));i.save(D+'glass_1024.webp',quality=90,alpha_quality=90,method=6);i.resize((1024,512),Image.LANCZOS).save(D+'glass_512.webp',quality=84,alpha_quality=80,method=6)
# what falls on the ground through it: the same sheet, out of focus, every window fading out at its edges
g=(im[...,:3]**2.2)*im[...,3:];o=np.zeros((128,256,3))
for x0,x1,y0,y1 in((0,64,0,128),(64,128,0,128),(128,192,0,128),(192,256,0,64),(192,256,64,128)):
    q=g[y0*8:y1*8,x0*8:x1*8].reshape(y1-y0,8,64,8,3).mean((1,3));q=nd.gaussian_filter(q,(2.2,2.2,0));u=np.linspace(-1,1,64)[None,:,None];v=np.linspace(-1,1,y1-y0)[:,None,None];o[y0:y1,x0:x1]=q*np.clip((1-u**2)*1.6,0,1)*np.clip((1-v**2)*1.4,0,1)
Image.fromarray((np.clip(srgb(o*.55),0,1)*255+.5).astype(np.uint8)).save(D+'glass_light.webp',quality=88,method=6)
