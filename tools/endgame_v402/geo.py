# Units: metres, x east, y north, z up. Everything is traced on the owner's picture (r1) and put back in 3D
# with the camera solved from that picture; r3 (the second picture) fills what r1 hides.
import json,math,random
import numpy as np
C=np.array([672.,378.])
_p=json.load(open('c1.json'));_q=json.load(open('c3.json'))
def look(pitch,yaw,roll):
    fw=np.array([np.sin(yaw)*np.cos(pitch),np.cos(yaw)*np.cos(pitch),-np.sin(pitch)]);r=np.array([np.cos(yaw),-np.sin(yaw),0]);d=np.cross(fw,r)
    c,s=np.cos(roll),np.sin(roll);return np.array([c*r+s*d,-s*r+c*d,fw])
def rv(v):
    v=np.array(v);a=np.linalg.norm(v);k=v/a;K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
CAM={1:(look(*_p[:3]),np.array([0,0,30.]),_p[3]*1000),3:(rv(_q[:3]),np.array(_q[3:6]),_q[6]*1000)}
def _d(c,u,v):
    M,t,f=CAM[c];return t,np.array([(u-C[0])/f,(v-C[1])/f,1])@M
def G(u,v,h=0,c=1):
    t,d=_d(c,u,v);return t+d*(h-t[2])/d[2]
def G3(u,v,h=0):return G(u,v,h,3)
def pix(X,c=1):
    M,t,f=CAM[c];Y=(np.asarray(X,float)-t)@M.T;return C+f*Y[...,:2]/Y[...,2:3]
def onwall(u,v,p0,p1,c=1):   # pixel -> (distance along the wall, height) on the vertical plane through p0,p1
    p0,p1=np.array(p0[:2]),np.array(p1[:2]);e=(p1-p0)/np.linalg.norm(p1-p0);n=np.array([-e[1],e[0]])
    t,d=_d(c,u,v);s=((p0-t[:2])@n)/(d[:2]@n);X=t+d*s;return float((X[:2]-p0)@e),float(X[2])
def zat(u,v,base,c=1):       # height of the point seen at (u,v) that stands over ground point base
    t,d=_d(c,u,v);b=np.array(base[:2]);s=((b-t[:2])@d[:2])/(d[:2]@d[:2]);return float(t[2]+d[2]*s)
