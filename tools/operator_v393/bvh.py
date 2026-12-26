import numpy as np
def load(p):
    names,par,off,stack=[],[],[],[];it=open(p).read().split('MOTION');end=False
    for l in it[0].splitlines():
        w=l.split()
        if not w: continue
        if w[0] in('ROOT','JOINT'): names.append(w[1]);par.append(stack[-1] if stack else -1);off.append(None);cur=len(names)-1
        elif w[0]=='End': cur=-2
        elif w[0]=='{': stack.append(cur)
        elif w[0]=='}': stack.pop()
        elif w[0]=='OFFSET' and cur>=0: off[cur]=[float(x) for x in w[1:]]
    d=np.array([l.split() for l in it[1].strip().splitlines()[2:]],float);T=len(d);n=len(names)
    r=np.radians(d[:,3:].reshape(T,n,3));c,s=np.cos(r),np.sin(r);z=np.zeros(T);o=np.ones(T)
    M=lambda *a:np.stack(a,-1).reshape(T,3,3);G=np.zeros((T,n,3,3));X=np.zeros((T,n,3));off=np.array(off)/100
    for i in range(n):
        y=M(c[:,i,0],z,s[:,i,0],z,o,z,-s[:,i,0],z,c[:,i,0]);x=M(o,z,z,z,c[:,i,1],-s[:,i,1],z,s[:,i,1],c[:,i,1]);q=M(c[:,i,2],-s[:,i,2],z,s[:,i,2],c[:,i,2],z,z,z,o);L=y@x@q
        if par[i]<0:G[:,i]=L;X[:,i]=d[:,:3]/100
        else:G[:,i]=G[:,par[i]]@L;X[:,i]=X[:,par[i]]+G[:,par[i]]@off[i]
    return names,par,off,G,X
def smooth(a,n):
    k=np.hanning(n+2)[1:-1];k/=k.sum();p=np.pad(a,[(n//2,n//2)]+[(0,0)]*(a.ndim-1),mode='edge');return np.apply_along_axis(lambda v:np.convolve(v,k,'valid'),0,p)[:len(a)]
