import json,struct,numpy as np
CT={5126:'<f4',5123:'<u2',5122:'<i2',5121:'u1',5120:'i1',5125:'<u4'};K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def q2m(q):
    x,y,z,w=np.moveaxis(q/np.linalg.norm(q,axis=-1,keepdims=True),-1,0)
    return np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1).reshape(q.shape[:-1]+(3,3))
class G:
    def __init__(s,p):
        b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=b[28+n:];s.N=s.j['nodes'];s.par={c:i for i,x in enumerate(s.N) for c in x.get('children',[])}
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];return np.frombuffer(s.b,CT[a['componentType']],a['count']*K[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1).astype(float)
    def rest(s):return s.eval({},1)
    def clip(s,name,fps=60):
        a=next(a for a in s.j['animations'] if a['name']==name);T=max(s.j['accessors'][x['input']]['max'][0] for x in a['samplers']);n=round(T*fps);t=np.arange(n+1)/fps;ch={}
        for c in a['channels']:
            sm=a['samplers'][c['sampler']];k=s.acc(sm['input'])[:,0];v=s.acc(sm['output']).copy()
            if c['target']['path']=='rotation':
                for i in range(1,len(v)):
                    if (v[i]*v[i-1]).sum()<0:v[i]*=-1
            ch[(c['target']['node'],c['target']['path'])]=np.stack([np.interp(t,k,v[:,d]) for d in range(v.shape[1])],1)
        return s.eval(ch,n+1),T
    def eval(s,ch,n):
        R={};X={}
        def go(i):
            if i in R:return
            x=s.N[i];q=ch.get((i,'rotation'),np.tile(np.array(x.get('rotation',(0,0,0,1)),float),(n,1)));t=ch.get((i,'translation'),np.tile(np.array(x.get('translation',(0,0,0)),float),(n,1)));L=q2m(q)
            if i in s.par:p=s.par[i];go(p);R[i]=R[p]@L;X[i]=X[p]+np.einsum('nab,nb->na',R[p],t)
            else:R[i]=L;X[i]=t
        for i in range(len(s.N)):go(i)
        return {s.N[i].get('name',str(i)):(R[i],X[i]) for i in R}
