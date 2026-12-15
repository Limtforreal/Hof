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

s=RUNTIME_PATH.read_text()
vs=re.search(r'const vertexSource=`(.*?)`;',s,re.S).group(1)
fs=re.search(r'const fragmentSource=`(.*?)`;',s,re.S).group(1)
vp=shader(0x8B31,vs);fp=shader(0x8B30,fs)
prog=g('glCreateProgram',U,[])();attach=g('glAttachShader',None,[U,U]);attach(prog,vp);attach(prog,fp);g('glLinkProgram',None,[U])(prog);ok=I();g('glGetProgramiv',None,[U,U,P])(prog,0x8B82,c.byref(ok));assert ok.value,'link failed';print('PASS GLES2 storm ocean vertex and fragment compile + link')
