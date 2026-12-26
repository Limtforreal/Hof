# What the war left behind (run inside export.py): wrecks, rubble, hedgehogs, burnt trees, soot. PROPS are the scanned models.
PROPS=[];DECALS=[];FIRES=[]
prop=lambda m,x,y,yaw=0,z=0,sc=1:PROPS.append((m,x,y,z,yaw,sc))
decal=lambda k,x,y,w,h=None,r=0,z=.03,n=():DECALS.append((k,x,y,z,w,h or w,r,*n))
def fire(x,y,z,s,smoke=0):FIRES.append((x,y,z,s,smoke))
def wreck(m,x,y,yaw,L,w,h,kind='metal'):
    prop(m,x,y,yaw);c,s=abs(math.cos(yaw)),abs(math.sin(yaw));f=.86 if min(c,s)>.2 else 1
    # an oblique wreck is two or three square blocks along its length
    n=3 if min(c,s)>.2 else 1;d=A(-math.sin(yaw),math.cos(yaw))
    for i in range(n):
        q=A(x,y)+d*L*((i+.5)/n-.5);l=L/n;solid(kind,q[0]-(w*c+l*s)*f/2,q[0]+(w*c+l*s)*f/2,q[1]-(w*s+l*c)*f/2,q[1]+(w*s+l*c)*f/2,0,h)
    decal('scorch',x,y,max(L,w)*1.5,None,rng.random()*6)
# --- the scene's own furniture, with the models the game already has ---
for b in BOX:
    if b[0]=='barrel':prop('barrel_red_v402',b[2],b[3],rng.random()*6)
    elif b[0]=='wooden_military_crate':prop('old_military_crate',b[2],b[3],b[8],b[4])
prop('truck_v402',-3.25,16.35,math.pi+.03)
for m,x,y,yaw,z,sc in(('painted_wooden_table',21.3,16.45,.15,0,.75),('painted_wooden_chair_01',20.6,15.6,2.2,0,1),('painted_wooden_chair_01',22.5,16.0,-.9,0,1),('painted_wooden_cabinet',23.7,16.9,-1.5,0,1),('metal_office_desk',17.3,46.2,math.pi,0,1),('painted_wooden_shelves',14.0,47.1,0,0,1),
 ('jerrycan',13.4,33.6,1,0,1),('jerrycan',14.0,33.4,.4,0,1),('jerrycan',-2.2,33.8,.4,0,1),('cement_bag',16.6,36.4,.1,0,1),('cement_bag',16.7,36.5,.4,.17,1),('cement_bag',16.0,36.5,1.4,0,1)):prop(m,x,y,yaw,z,sc)
# --- the communication tower: a lattice mast on its foundation ---
tx,ty=[(b[2],b[3]) for b in BOX if b[0]=='mast base'][0];MH=17;hw=lambda z:1.35-1.0*z/MH;lv=[0,2.4,4.8,7,9,11,12.8,14.5,16,17]
cr=[(-1,-1),(1,-1),(1,1),(-1,1)]
for a,b in cr:beam('steel',(tx+a*hw(0),ty+b*hw(0),.4),(tx+a*hw(MH),ty+b*hw(MH),MH),.10)
for z0,z1 in zip(lv,lv[1:]):
    for i in range(4):
        (a,b),(c,d)=cr[i],cr[(i+1)%4];beam('steel',(tx+a*hw(z1),ty+b*hw(z1),z1),(tx+c*hw(z1),ty+d*hw(z1),z1),.05);beam('steel',(tx+a*hw(z0),ty+b*hw(z0),max(z0,.45)),(tx+c*hw(z1),ty+d*hw(z1),z1),.04)
for z,a in((14.2,.3),(12.4,2.4),(15.6,4.2)):beam('skip',(tx+.55*math.cos(a),ty+.55*math.sin(a),z),(tx+.8*math.cos(a),ty+.8*math.sin(a),z),.9,8,1.,.5)
beam('steel',(tx,ty,MH),(tx,ty,MH+3.4),.06)
# --- wrecks ---
wreck('tank_v402',19.6,2.7,1.25,6.9,3.5,1.35);wreck('burnt_suv_v402',-3.6,2.4,.55,4.7,1.95,1.35);wreck('burnt_sedan_v402',9.6,40.6,1.35,4.7,1.9,1.3)
fire(20.6,3.0,1.25,1.5,9);fire(-3.9,2.9,.75,.9,6);fire(10.4,40.7,.7,.7,0);fire(24.7,33.7,.25,.9,5)
heap(24.7,33.7,1.2,10,.3,False,('char','slab','char'))
# --- rubble where the walls were hit ---
for x,y,r,n,h in((10.6,8.7,1.1,16,.5),(5.7,15.2,.9,12,.4),(9.0,13.0,1.1,14,.34),(12.9,8.2,1.0,12,.4),(17.2,14.9,1.1,14,.42),(23.5,10.2,1.0,12,.4),(19.4,10.3,.9,10,.3),
 (21.1,31.2,1.0,14,.45),(27.6,30.9,1.1,14,.45),(27.9,36.1,1.0,12,.4),(22.3,36.1,.9,12,.4),(6.1,31.9,.9,12,.4),(9.9,36.7,1.2,16,.5),(4.7,29.7,.7,8,.3),(14.9,28.6,.6,8,.28),
 (-.4,40.6,.8,10,.35),(3.9,41.9,1.0,14,.45),(12.1,45.9,.8,10,.35),(24.0,20.2,.8,10,.32),(17.0,19.3,.8,10,.3),(-.6,10.4,.9,14,.45),(-4.6,28.3,.6,8,.28),(18.9,37.3,.8,10,.35),(3.1,11.8,.9,12,.38),(27.4,24.6,.9,12,.4),(-8.6,33.0,1.0,12,.4),(-7.2,9.6,1.0,12,.4)):heap(x,y,r,n,h)
for x0,x1,y0,y1,n in((-1,24,18,29,170),(-1,12,38,46,70),(5,11,8.2,15.8,70),(16.4,24,9.6,17.4,80),(20.2,28.4,30.2,37,60),(-9,26,-.5,6,110),(-9.6,-6.4,10,40,60),(6,15,30,36,50),(13,19,28,42,50)):
    for _ in range(n):chunk(rng.uniform(x0,x1),rng.uniform(y0,y1),0,rng.uniform(.06,.2)+.18*(rng.random()<.06),('slab','slab','block','plaster')[rng.integers(4)])
# snapped timbers and bent steel
for x,y,a,l,z in((7.4,20.8,.4,2.6,.1),(14.6,24.6,1.9,2.2,.1),(3.2,33.4,2.7,2.4,.1),(20.4,21.0,.9,2.4,.1),(10.2,10.9,.7,3.0,.5),(18.6,12.2,2.2,2.6,.35),(23.2,34.8,.3,3.2,.5),(25.6,32.0,2.0,2.8,.4),(.8,42.6,1.2,2.4,.1),(12.0,39.2,2.9,2.8,.1),(6.0,3.2,.5,3.0,.1),(-6.8,6.6,1.4,2.8,.1),(15.2,4.4,2.4,2.8,.1)):
    beam(('char','beam')[rng.random()<.45],(x,y,.08),(x+l*math.cos(a),y+l*math.sin(a),z),.17)
for x,y,z,dx,dy in((6.6,16.2,2.2,1,0),(8.9,16.2,1.2,1,0),(4.8,9.2,1.7,0,1),(22.6,9.05,2.5,1,0),(-1.42,28.7,1.5,0,1),(-1.42,26.5,1.4,0,1),(5.6,7.75,1.7,1,0),(8.7,35.6,3.6,1,0),(12.8,35.6,4.4,1,0),(22.5,37.3,4.4,1,0),(28.0,29.75,4.6,1,0),(24.9,29.75,4.1,1,0),(15.8,7.6,1.8,0,1)):rebar(x,y,z,5,dx,dy)
# --- the edge of the battlefield: nobody leaves past it, and it says why ---
def hedgehog(x,y,s=1.):
    a=rng.random()*3
    for i in range(3):
        d=A(math.cos(a+i*2.094)*.72,math.sin(a+i*2.094)*.72,.62)*s;c=A(x,y,.62*s);beam('rusty',c-d,c+d,.15*s,4,.9)
def bagwall(x,y,a,n,rows=3):
    d=A(math.cos(a),math.sin(a))
    for r in range(rows):
        for i in range(n-(r%2)):
            q=A(x,y)+d*((i-(n-1)/2+.5*(r%2))*.56)+rng.normal(0,.02,2);v=ICO*A(.31,.19,.115);v=np.sign(v)*np.abs(v/A(.31,.19,.115))**.7*A(.31,.19,.115);w=v@np.array(Matrix.Rotation(a+rng.normal(0,.08),3,'Z')).T+A(*q,.1+r*.18);add('bag',w[IF],v[IF],rng.uniform(.75,1.1))
def stump(x,y,h):
    t=(rng.normal(0,.07)*h,rng.normal(0,.07)*h);beam('char',(x,y,-.1),(x+t[0],y+t[1],h),.34,6,rng.uniform(.8,1.6),.12)
    for _ in range(int(h*1.1)):
        k=rng.uniform(.35,.95);a=rng.random()*6.28;l=rng.uniform(.5,1.5)*(1.2-k);b=(x+t[0]*k,y+t[1]*k,h*k);beam('char',b,(b[0]+l*math.cos(a),b[1]+l*math.sin(a),b[2]+l*rng.uniform(.1,.8)),.09,3,1.,.02)
X0,X1,Y0,Y1=CX-19.4,CX+19.4,CY-25.8,CY+25.8;edge=[]
for x in np.arange(X0+1.2,X1,2.7):edge+=[(x,Y0-.75,0),(x,Y1+.75,0)]
for y in np.arange(Y0+1.2,Y1,2.7):edge+=[(X0-.75,y,1.5708),(X1+.75,y,1.5708)]
for i,(x,y,a) in enumerate(edge):
    x+=rng.normal(0,.2)*(a==0);k=[0,1,2,3,0,4,1,5][(i*5+i//4)%8]
    if k==0:hedgehog(x,y,rng.uniform(1.,1.25))
    elif k==1:prop('jersey_barrier',x,y,a+rng.normal(0,.12))
    elif k==2:bagwall(x,y,a,4,4)
    elif k==3:heap(x,y,1.15,11,.6,False)
    elif k==4:beam('char',(x-1.3*math.cos(a+.2),y-1.3*math.sin(a+.2),.2),(x+1.3*math.cos(a+.2),y+1.3*math.sin(a+.2),.32),.36,6,1.2)
    else:box('conc',(x,y,.55),(2.0 if a==0 else .28,.28 if a==0 else 2.0,1.3),(rng.normal(0,.12),rng.normal(0,.12),0),.8,.25);heap(x,y,.7,6,.3,False)
for x,y,h in((-11.8,8,6),(-12.6,21,7),(-11.6,34,5),(-13,45,7),(30.2,6,6),(31.4,18,7.5),(30.0,31,5.5),(31.5,43,7),(3,-3,6.5),(12.5,-3.4,7),(25,-3,6),(-6,-3.2,5.5),(15,52.6,6),(25,52.4,7),(5,53,6.5)):stump(x,y,h)
# burning ground past the edge, under tall smoke
for x,y,s,h in((-17,12,1.9,24),(-15,42,1.5,0),(35,22,2.0,26),(33,48,1.4,0),(9,-10,1.7,20),(26,-8,1.3,0),(12,60,1.8,22)):
    fire(x,y,.1,s,h)
    for _ in range(3):a=rng.random()*6.28;beam('char',(x+.8*math.cos(a),y+.8*math.sin(a),.05),(x-1.1*math.cos(a+.3),y-1.1*math.sin(a+.3),.35),.24,5,1.)
# --- soot and shell scars on the ground and the walls (normal for the walls) ---
for x,y,w in((2.6,22.8,3.2),(12.6,19.2,3.4),(8.6,28.0,2.6),(18.9,29.0,2.8),(3.4,38.6,3.0),(10.8,43.6,2.8),(21.6,27.2,2.4),(6.8,5.2,3.6),(13.2,3.0,3.0),(26.0,7.0,3.2),(-8.2,16.6,3.4),(-8.4,28.0,2.8),(-3.6,38.2,2.4),(20.4,13.4,2.8),(8.6,11.6,2.6),(24.7,33.7,3.0),(27.6,41.0,3.2),(16.2,49.2,3.0)):decal('crater',x,y,w,None,rng.random()*6)
for x,y,w in((5.4,24.6,2.6),(16.8,22.0,2.8),(10.2,38.6,2.6),(1.0,28.0,2.4),(22.6,19.6,2.2),(14.8,43.2,2.2)):decal('scorch',x,y,w,None,rng.random()*6)
for x,y,z,w,h,nx,ny in((8.4,16.36,1.5,2.4,2.2,0,1),(15.62,15.8,1.4,2.4,2.2,-1,0),(20.4,17.98,1.6,2.6,2.2,0,1),(24.7,24.0,1.4,2.6,2.2,-1,0),(-1.2,14.0,1.4,2.4,2.2,1,0),(-1.32,33.0,1.4,2.4,2.2,1,0),(23.0,29.55,1.7,2.6,2.4,0,-1),(19.55,32.4,1.6,2.4,2.4,-1,0),(14.6,42.68,1.6,1.9,2.1,0,-1),(9.0,46.74,1.4,2.6,2.2,0,-1),(4.6,44.6,2.2,2.6,2.6,-1,0),(-4.4,40.92,2.6,2.8,2.8,0,-1),(21.4,24.28,1.4,2.2,2.0,0,-1)):decal('soot',x,y,w,h,0,z,(nx,ny))
for x,y,z,w,nx,ny in((6.0,16.36,1.5,1.5,0,1),(10.7,16.3,1.4,1.4,0,1),(15.62,17.2,1.5,1.3,-1,0),(23.2,17.98,1.6,1.4,0,1),(24.78,21.0,1.4,1.6,-1,0),(-1.18,18.5,1.4,1.6,1,0),(-1.15,11.2,1.5,1.6,1,0),(-1.3,36.2,1.5,1.5,1,0),(20.6,29.55,1.6,1.5,0,-1),(27.0,29.55,1.7,1.6,0,-1),(19.55,36.6,1.5,1.4,-1,0),(17.0,42.68,1.6,1.3,0,-1),(12.78,45.0,1.5,1.4,-1,0),(6.6,46.74,1.4,1.6,0,-1),(4.55,42.4,2.0,1.8,-1,0),(-6.4,40.92,2.4,1.8,0,-1),(-1.55,43.4,2.0,1.8,1,0),(22.6,24.28,1.4,1.3,0,-1),(-5.62,33.4,1.3,1.5,1,0),(-5.66,27.0,1.3,1.5,1,0),(11.68,10.0,1.4,1.5,1,0)):decal('holes',x,y,w,None,0,z,(nx,ny))
