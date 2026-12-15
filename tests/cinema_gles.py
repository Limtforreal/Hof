import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent));from current_build import RUNTIME_PATH
import os,ctypes as c,re
from pathlib import Path
os.environ['EGL_PLATFORM']='surfaceless';os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
E=c.CDLL('libEGL.so.1');I=c.c_int;U=c.c_uint;P=c.c_void_p;F=c.c_float;S=c.c_char_p
def fn(lib,name,rest,args):
 f=getattr(lib,name);f.restype=rest;f.argtypes=args;return f
def e(n,r,a):return fn(E,n,r,a)
def g(n,r,a):
 ptr=e('eglGetProcAddress',P,[S])(n.encode());assert ptr,n;return c.CFUNCTYPE(r,*a)(ptr)
d=e('eglGetDisplay',P,[P])(None);a=I();b=I();assert e('eglInitialize',U,[P,P,P])(d,c.byref(a),c.byref(b));assert e('eglBindAPI',U,[U])(0x30A0)
attrs=(I*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038);cfg=P();n=I();assert e('eglChooseConfig',U,[P,P,P,I,P])(d,attrs,c.byref(cfg),1,c.byref(n)) and n.value
surf=e('eglCreatePbufferSurface',P,[P,P,P])(d,cfg,(I*5)(0x3057,64,0x3056,48,0x3038));ctx=e('eglCreateContext',P,[P,P,P,P])(d,cfg,None,(I*3)(0x3098,2,0x3038));assert e('eglMakeCurrent',U,[P,P,P,P])(d,surf,surf,ctx)
s=RUNTIME_PATH.read_text()
def shader(t,src):
 sh=g('glCreateShader',U,[U])(t);src=S(src.encode());g('glShaderSource',None,[U,I,P,P])(sh,1,c.byref(src),None);g('glCompileShader',None,[U])(sh);ok=I();g('glGetShaderiv',None,[U,U,P])(sh,0x8B81,c.byref(ok));log=c.create_string_buffer(8192);g('glGetShaderInfoLog',None,[U,I,P,P])(sh,8192,None,log);assert ok.value,log.value;return sh
v=shader(0x8B31,'attribute vec2 p; varying vec2 vUV; void main(){vUV=p*.5+.5;gl_Position=vec4(p,0.,1.);}')
def program(src):
 p=g('glCreateProgram',U,[])();attach=g('glAttachShader',None,[U,U]);attach(p,v);attach(p,shader(0x8B30,src));g('glLinkProgram',None,[U])(p);ok=I();g('glGetProgramiv',None,[U,U,P])(p,0x8B82,c.byref(ok));assert ok.value;return p
pa,pr=[program(re.search(r'const FSR_'+n+r'=`(.*?)`;',s,re.S).group(1)) for n in ['EASU','RCAS']]
def texture(w,h,data):
 t=U();g('glGenTextures',None,[I,P])(1,c.byref(t));g('glBindTexture',None,[U,U])(0xDE1,t.value);param=g('glTexParameteri',None,[U,U,I]);
 for k,v in [(0x2801,0x2600),(0x2800,0x2600),(0x2802,0x812F),(0x2803,0x812F)]:param(0xDE1,k,v)
 g('glTexImage2D',None,[U,I,I,I,I,I,U,U,P])(0xDE1,0,0x1908,w,h,0,0x1908,0x1401,data);return t.value
raw=bytes(v for y in range(24) for x in range(32) for v in ([220,130,80,255] if x>y+4 else [30,60,120,255]));buf=c.create_string_buffer(raw);t0=texture(32,24,buf);t1=texture(64,48,None)
fb=U();g('glGenFramebuffers',None,[I,P])(1,c.byref(fb));bind=g('glBindFramebuffer',None,[U,U]);bind(0x8D40,fb.value);g('glFramebufferTexture2D',None,[U,U,U,U,I])(0x8D40,0x8CE0,0xDE1,t1,0);assert g('glCheckFramebufferStatus',U,[U])(0x8D40)==0x8CD5
verts=(F*8)(-1,-1,1,-1,-1,1,1,1)
def draw(p,t,w,h,sharp=None):
 g('glUseProgram',None,[U])(p);g('glBindTexture',None,[U,U])(0xDE1,t);loc=g('glGetUniformLocation',I,[U,S]);g('glUniform1i',None,[I,I])(loc(p,b'textureSampler'),0);g('glUniform2f',None,[I,F,F])(loc(p,b'sourceSize'),w,h)
 if sharp is not None:g('glUniform1f',None,[I,F])(loc(p,b'sharpness'),sharp)
 i=g('glGetAttribLocation',I,[U,S])(p,b'p');g('glEnableVertexAttribArray',None,[U])(i);g('glVertexAttribPointer',None,[U,I,U,U,I,P])(i,2,0x1406,0,0,verts);g('glViewport',None,[I,I,I,I])(0,0,64,48);g('glDrawArrays',None,[U,I,I])(5,0,4)
draw(pa,t0,32,24);bind(0x8D40,0);draw(pr,t1,64,48,.45);out=(c.c_ubyte*(64*48*4))();g('glReadPixels',None,[I,I,I,I,U,U,P])(0,0,64,48,0x1908,0x1401,out);assert g('glGetError',U,[])()==0;left=list(out[:4]);right=list(out[252:256]);assert left[2]>90 and right[0]>180 and left[3]==right[3]==255,(left,right);print('PASS GLES2 two-pass EASU + RCAS 32x24 -> 64x48',left,right)

fx=program(re.search(r"const FX_POST=`(.*?)`;",s,re.S).group(1))
g('glUseProgram',None,[U])(fx);loc=g('glGetUniformLocation',I,[U,S]);g('glUniform2f',None,[I,F,F])(loc(fx,b'pixel'),1/64,1/48);g('glUniform2f',None,[I,F,F])(loc(fx,b'motion'),.006,.002);g('glUniform1f',None,[I,F])(loc(fx,b'bloom'),.48);draw(fx,t1,64,48);assert g('glGetError',U,[])()==0;print('PASS GLES2 screen FX compile + draw')

fast=program(re.search(r"const MOBILE_RECONSTRUCT=`(.*?)`;",s,re.S).group(1))
g('glBindTexture',None,[U,U])(0xDE1,t0)
for k in (0x2801,0x2800):g('glTexParameteri',None,[U,U,I])(0xDE1,k,0x2601)
draw(fast,t0,32,24,.45)
out2=(c.c_ubyte*(64*48*4))();g('glReadPixels',None,[I,I,I,I,U,U,P])(0,0,64,48,0x1908,0x1401,out2)
assert g('glGetError',U,[])()==0
assert list(out2[:4])==[30,60,120,255] and list(out2[252:256])==[220,130,80,255]
assert all(out2[i]==255 for i in range(3,len(out2),4))
assert all(30<=out2[i]<=220 and 60<=out2[i+1]<=130 and 80<=out2[i+2]<=120 for i in range(0,len(out2),4))
print('PASS mobile reconstruction: compile, upscale, flat colors, alpha, anti-ringing bounds')

# Evaluate the actual JS shader construction, not a handwritten copy.
import subprocess
start=s.index('const FSR_EASU=');end=s.index('let upscaler=null;',start)
edge_src=subprocess.check_output(['node','-e',s[start:end]+';process.stdout.write(MOBILE_QUALITY_RECONSTRUCT)'],text=True)
edge=program(edge_src);g('glBindTexture',None,[U,U])(0xDE1,t0)
for k in (0x2801,0x2800):g('glTexParameteri',None,[U,I,I])(0xDE1,k,0x2600)
for sharp in (0.,.45,1.):
 draw(edge,t0,32,24,sharp);arr=(c.c_ubyte*(64*48*4))();g('glReadPixels',None,[I,I,I,I,U,U,P])(0,0,64,48,0x1908,0x1401,arr);assert g('glGetError',U,[])()==0
 assert list(arr[:4])==[30,60,120,255] and list(arr[252:256])==[220,130,80,255]
 assert all(30<=arr[i]<=220 and 60<=arr[i+1]<=130 and 80<=arr[i+2]<=120 and arr[i+3]==255 for i in range(0,len(arr),4))
print('PASS quality edge reconstruction: actual GLSL compiled and drawn at 3 sharpness settings, flat colors and edge clamp')

# Actual fused shaders, including 0-effect exact baseline, saturated colours and dark detail.
import json
shaders=json.loads(subprocess.check_output(['node','-e',s[start:end]+';process.stdout.write(JSON.stringify([MOBILE_CINEMA_FAST,MOBILE_CINEMA_EDGE]))'],text=True))
assert [x.count('texture2D(') for x in shaders]==[7,3] # 5 direct or 12 calls through fetchPixel, plus 2 conditional motion reads
loc=g('glGetUniformLocation',I,[U,S]);uniform1=g('glUniform1f',None,[I,F]);uniform2=g('glUniform2f',None,[I,F,F]);use=g('glUseProgram',None,[U])
def capture(p,tex,grade=0,bloom=0,motion=(0,0)):
 use(p);uniform1(loc(p,b'cinemaGrade'),grade);uniform1(loc(p,b'cinemaBloom'),bloom);uniform2(loc(p,b'cinemaMotion'),*motion);draw(p,tex,32,24,.45)
 arr=(c.c_ubyte*(64*48*4))();g('glReadPixels',None,[I,I,I,I,U,U,P])(0,0,64,48,0x1908,0x1401,arr);assert g('glGetError',U,[])()==0;return bytes(arr)
# 4 flat swatches and a bright spot, with smooth dark ramp.
raw2=bytes(v for y in range(24) for x in range(32) for v in ([0,0,0,255] if x<8 else [35,35,35,255] if x<16 else [230,15,100,255] if x<24 else [15,210,240,255]));t2=texture(32,24,c.create_string_buffer(raw2))
for i,glsl in enumerate(shaders):
 p=program(glsl);ref=[fast,edge][i];g('glBindTexture',None,[U,U])(0xDE1,t2)
 for k in (0x2801,0x2800):g('glTexParameteri',None,[U,I,I])(0xDE1,k,0x2600 if i else 0x2601)
 a=capture(ref,t2);b=capture(p,t2);assert max(abs(x-y) for x,y in zip(a,b))<=1
 c1=capture(p,t2,1,0);c2=capture(p,t2,1,.085,(.005,.002));
 def px(buf,x,y=24):return tuple(buf[(y*64+x)*4:(y*64+x)*4+4])
 assert px(c1,5)==(0,0,0,255)
 assert sum(px(c1,23)[:3])>sum(px(a,23)[:3]);assert px(c1,39)[0]>200 and px(c1,39)[1]<35;assert px(c1,55)[2]>220 and px(c1,55)[0]<40
 assert all(c2[j]==255 for j in range(3,len(c2),4));assert c1!=c2
 print('PASS fused cinema', ['fast','edge'][i], 'dark',px(a,23),'->',px(c1,23),'magenta',px(c1,39),'cyan',px(c1,55),'neutral toggle, bloom+blur')
