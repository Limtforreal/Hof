# ground masks 2048^2 over x[-70,90] y[-55,105] : R grass, G rut depth, B road/bare
import numpy as np,cv2
from geo import *
N=2048;X0,Y0,S=-70.,-55.,160.
rng=np.random.default_rng(5)
def noise(sc,seed,o=4):
    r=np.random.default_rng(seed);a=np.zeros((N,N),np.float32);k=1
    for i in range(o):
        n=int(sc*2**i);a+=cv2.resize(r.random((n,n),np.float32),(N,N),interpolation=cv2.INTER_CUBIC)*k;k*=.5
    a-=a.min();return a/a.max()
def im(p):p=np.asarray(p)[...,:2];return np.stack([(p[...,0]-X0)/S*N,(p[...,1]-Y0)/S*N],-1)
def smooth(p,it=4):
    p=np.array(p,float)
    for _ in range(it):
        q=[p[0]]
        for a,b in zip(p[:-1],p[1:]):q+=[a*.75+b*.25,a*.25+b*.75]
        p=np.array(q+[p[-1]])
    return p
road=[[G3(*q) for q in L] for L in [
 [(-60,250),(20,235),(90,195),(190,192),(330,150),(480,75),(640,32),(790,22),(880,60),(940,110),(1010,200),(1100,300),(1190,420),(1225,530),(1160,640),(1085,790)],
 [(0,325),(60,360),(100,430),(140,520),(210,640),(300,790)],[(190,-60),(200,30),(150,130),(90,195),(20,260)],[(1225,530),(1300,470),(1400,440)],[(40,330),(60,260),(90,195)]]]
W=smooth(road[0])
road.append([(-12.4,23),(-12.2,16),(-10.5,6),(-4,-.5),(4,-1.2),(13.5,2.2)])
inner=[[G(*q) for q in L] for L in [
 [(530,790),(505,690),(500,610),(518,540),(505,505),(470,480)],[(518,560),(530,490),(570,455),(640,432),(700,410)],[(610,430),(660,455),(720,480),(790,478),(850,440),(870,410)],[(640,445),(700,490),(770,500),(840,460)],[(600,700),(545,600),(530,520),(560,470),(650,440)],[(840,470),(850,540),(830,590)],[(400,300),(385,420),(330,520)]]]
inner.append([G(518,700),(2.2,7,0),(1.5,1,0),(-1,-1,0)])
rd=np.zeros((N,N),np.float32);rut=np.zeros((N,N),np.float32)
def line(a,p,w,v):cv2.polylines(a,[np.round(im(p)*16).astype(np.int32)],False,float(v),max(1,int(w/S*N)),cv2.LINE_AA,4)
def off(p,o):
    p=np.asarray(p)[:,:2];t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;return p+np.c_[-t[:,1],t[:,0]]*o
for L in road:line(rd,smooth(L),4.6,1)
for k,L in enumerate(road+inner):
    p=smooth(L);n=5 if k<len(road) else 3
    for j in range(n):
        q=off(p,rng.uniform(-.55,.55)*(1.6 if k<len(road) else 1))
        for s in(-.8,.8):
            t=np.zeros((N,N),np.float32);line(t,off(q,s+rng.uniform(-.08,.08)),.26,1);rut=np.maximum(rut,t*rng.uniform(.45,1))
rd=cv2.GaussianBlur(rd,(0,0),9)
yy,xx=np.mgrid[0:N,0:N].astype(np.float32);wx=X0+xx/N*S;wy=Y0+yy/N*S
def box(x0,x1,y0,y1,soft=1.):
    d=np.maximum(np.maximum(x0-wx,wx-x1),np.maximum(y0-wy,wy-y1));return np.clip(.5-d/soft,0,1)
inside=np.maximum(box(-1.4,25,17,46.9),box(-1.4,4.9,5,20));inside=np.maximum(inside,box(4.8,24.5,8,18));inside=np.maximum(inside,box(-5.8,-1.4,23.5,42))
n1=noise(24,1);n2=noise(110,2);n3=noise(8,3)
g=np.clip((n1*.6+n2*.55+n3*.35-.42)*3.2,0,1)
gr=g*(1-inside)*(1-np.clip(rd*1.5,0,1))
# grass that grows inside: foot of the walls, west lane north garden, south strip
edge=np.zeros((N,N),np.float32)
for a,b,w in [((-1.2,13),(-1.2,24),1.6),((-1.4,5),(-1.2,14),2.4),((4.3,8),(4.3,16),1.),((-5.4,24),(-5.4,41),1.),((-1.6,25),(-1.8,40),.8),((-3.6,37),(-3.6,41),4.),((5.2,46.4),(12.5,46.4),.9),((19.3,38),(19.3,42),.8),((24.6,18.5),(24.6,29),.9),((15.3,14),(15.3,18),1.),((19.,24.5),(19.,28),.7),((2.2,14),(2.8,19),1.3),((1.6,20),(2.4,22),1.2)]:line(edge,[a,b],w*1.5,1)
edge=cv2.GaussianBlur(edge,(0,0),7)
tc=G(752,412);cv2.circle(edge,tuple(int(v) for v in im(tc)),int(2.6/S*N),.9,-1);edge=cv2.GaussianBlur(edge,(0,0),4)
gr=np.maximum(gr,np.clip(edge*1.5-.35,0,1)*np.clip((n2*.8+n1*.5-.32)*3,0,1))
rut=cv2.GaussianBlur(rut,(0,0),1.1);gr*=1-np.clip(rut*1.3,0,1)*.8
m=np.stack([np.zeros_like(gr),np.clip(rd,0,1),rut,gr],-1) # BGR-> file: r=grass g=rut b=road
cv2.imwrite('mask.png',(np.dstack([np.clip(rd,0,1),rut,gr])[::-1]*255).astype(np.uint8))
np.savez_compressed('mask.npz',grass=gr[::2,::2],rut=rut,road=rd[::2,::2],roadline=W)
